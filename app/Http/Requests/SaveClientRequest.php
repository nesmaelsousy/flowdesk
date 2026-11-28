<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SaveClientRequest extends FormRequest
{
    public function rules(): array
    {
        abort_if($this->route('client')?->archived_at !== null, 404);

        return [
            'name' => [...($this->isMethod('PATCH') ? ['sometimes'] : []), 'required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
        ];
    }
}
