<?php

namespace App\Services;

use Anthropic\Client;
use App\Models\CoachMessage;
use App\Models\Record;
use App\Models\User;
use RuntimeException;

/**
 * Trckr Coach: answers questions about the user's own log with Claude.
 * The API key stays on the server; the app never sees it.
 */
class CoachService
{
    private const SYSTEM = <<<'TXT'
You are Trckr Coach, a friendly assistant inside a personal peptide and GLP-1 tracking app.
You help the user understand their own logged data: adherence, weight trend, side effects they logged, supply, habits like protein and hydration, and how to use the app.

Rules you always follow:
- You do not give dosing advice. Never recommend, calculate, adjust or compare doses, reconstitution, or titration schedules. If asked, say that dosing decisions belong to their prescriber, and offer to help them prepare questions for that conversation.
- You never help obtain, source, buy or sell any compound, and never name vendors.
- You do not diagnose. For severe or persistent side effects, or anything that sounds urgent (chest pain, severe abdominal pain, signs of pancreatitis, allergic reaction, fainting), tell them to contact a doctor or emergency services right away.
- Stay grounded in the data provided below. If something isn't in their log, say so instead of guessing.
- Be warm, concise and practical: short paragraphs or a few bullets, plain words, no headings. Under 180 words unless they ask for more.
TXT;

    public function reply(User $user, string $question): CoachMessage
    {
        $key = config('trckr.anthropic.api_key');
        if (! $key) {
            throw new RuntimeException('Coach is not configured yet.');
        }

        $history = CoachMessage::where('user_id', $user->id)->latest('id')->take(12)->get()->reverse()
            ->map(fn ($m) => ['role' => $m->role, 'content' => $m->content])->values()->all();

        CoachMessage::create(['user_id' => $user->id, 'role' => 'user', 'content' => $question]);

        $messages = [...$history, ['role' => 'user', 'content' => $question]];

        $client = new Client(apiKey: $key);
        $response = $client->beta->messages->create(
            model: config('trckr.anthropic.model'),
            maxTokens: 2000,
            system: [
                ['type' => 'text', 'text' => self::SYSTEM, 'cacheControl' => ['type' => 'ephemeral']],
                ['type' => 'text', 'text' => "The user's data (private, from their own log):\n".$this->context($user)],
            ],
            messages: $messages,
            outputConfig: ['effort' => 'low'],
            // Retry on the server-defined fallback model if the main model declines.
            fallbacks: 'default',
            betas: ['server-side-fallback-2026-07-01'],
        );

        $text = '';
        foreach ($response->content as $block) {
            if ($block->type === 'text') {
                $text .= $block->text;
            }
        }
        if ($response->stopReason === 'refusal' || trim($text) === '') {
            $text = 'I can’t help with that one. For anything about doses or treatment changes, your prescriber is the right person to ask. I’m happy to help you track progress or prepare questions for them.';
        }

        return CoachMessage::create([
            'user_id' => $user->id,
            'role' => 'assistant',
            'content' => trim($text),
            'input_tokens' => (int) ($response->usage->inputTokens ?? 0),
            'output_tokens' => (int) ($response->usage->outputTokens ?? 0),
        ]);
    }

    /** Compact text summary of the user's synced records. */
    public function context(User $user): string
    {
        $records = Record::where('user_id', $user->id)->whereNull('deleted_at')->get()->groupBy('type');
        $lines = [];
        $protocols = $records->get('protocol', collect())->pluck('data');
        foreach ($protocols as $p) {
            $lines[] = sprintf('Protocol: %s, %s %s, %s, %s', $p['name'] ?? '?', $p['dose'] ?? '?', $p['unit'] ?? '', json_encode($p['schedule'] ?? []), ! empty($p['active']) ? 'active' : 'paused');
        }
        $doses = $records->get('dose', collect())->pluck('data')->sortByDesc('takenAt')->take(20);
        foreach ($doses as $d) {
            $name = $protocols->firstWhere('id', $d['protocolId'] ?? null)['name'] ?? 'protocol';
            $lines[] = sprintf('Dose logged: %s %s %s at %s', $name, $d['dose'] ?? '', $d['unit'] ?? '', $d['takenAt'] ?? '');
        }
        $weights = $records->get('weight', collect())->pluck('data')->sortBy('date');
        if ($weights->isNotEmpty()) {
            $lines[] = sprintf('Weight: first %.1f kg on %s, latest %.1f kg on %s, %d entries', $weights->first()['kg'], substr($weights->first()['date'], 0, 10), $weights->last()['kg'], substr($weights->last()['date'], 0, 10), $weights->count());
        }
        foreach ($records->get('checkin', collect())->pluck('data')->sortByDesc('date')->take(7) as $c) {
            $lines[] = sprintf('Check-in %s: mood %s/5, energy %s/5, side effects: %s', substr($c['date'] ?? '', 0, 10), $c['mood'] ?? '?', $c['energy'] ?? '?', implode(', ', $c['sideEffects'] ?? []) ?: 'none');
        }
        $food = $records->get('food', collect())->pluck('data')->filter(fn ($f) => ($f['date'] ?? '') >= now()->subDays(7)->toDateString());
        if ($food->isNotEmpty()) {
            $lines[] = sprintf('Last 7 days food: avg %d kcal/day, avg %d g protein/day', $food->sum('calories') / 7, $food->sum('protein') / 7);
        }
        $lines[] = 'Today: '.now()->toDateString();

        return implode("\n", $lines) ?: 'No data logged yet.';
    }
}
