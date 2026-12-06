<?php

namespace App\Support;

/** Health record types the app syncs. Anything else is rejected. */
final class RecordTypes
{
    public const ALL = ['protocol', 'dose', 'supply', 'weight', 'measurement', 'photo', 'checkin', 'food', 'settings'];
}
