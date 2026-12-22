<?php

return [
    'force_env' => env('AREA3_TELEGRAM_OTP_FORCE_ENV', false),
    'mode' => env('AREA3_TELEGRAM_OTP_MODE', 'off'),
    'pilot_user_ids' => array_filter(array_map('trim', explode(',', (string) env('AREA3_TELEGRAM_OTP_PILOT_USER_IDS', '')))),
];
