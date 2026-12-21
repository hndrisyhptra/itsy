<?php

namespace App\Services;

use App\Models\PrototypeWorkspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

final class EvpSignatory
{
    public const DEFAULT = ['name' => 'JOKO WIYONO', 'job' => 'EVP Area Jawa Bali', 'nik' => '730335'];

    public static function validate(array $values): array
    {
        return Validator::make(['evp' => $values], [
            'evp' => 'required|array:name,job,nik',
            'evp.name' => ['required', 'string', 'max:150', 'not_regex:/[<>\p{Cc}\p{Zl}\p{Zp}]/u'],
            'evp.job' => ['required', 'string', 'max:150', 'not_regex:/[<>\p{Cc}\p{Zl}\p{Zp}]/u'],
            'evp.nik' => ['required', 'string', 'regex:/^[0-9]{1,20}$/D'],
        ])->validate()['evp'];
    }

    public static function current(PrototypeWorkspace $workspace): array
    {
        $value = DB::table('workflow_metadata')->where('id_workspace', $workspace->id)->value('metadata->settings->evpSignatory');

        return $value ? json_decode($value, true, 512, JSON_THROW_ON_ERROR) : self::DEFAULT;
    }
}
