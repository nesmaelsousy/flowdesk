<?php

namespace App\Http\Requests;

use App\Models\EmployeeProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;

class SaveEmployeeRequest extends FormRequest
{
    public const PROFILE_FIELDS = [
        'department_id', 'job_title', 'hire_date', 'employment_type', 'phone',
        'work_location', 'address', 'emergency_contact_name', 'emergency_contact_phone',
    ];

    public function rules(): array
    {
        $employee = $this->route('employee');
        abort_if($employee && (! $employee->isEmployee() || $employee->archived_at !== null), 404);

        $email = Rule::unique('users', 'email');
        if ($employee) {
            $email->ignore($employee);
        }

        $accountPresence = $employee ? 'sometimes' : 'required';
        $needsProfile = ! $employee || (
            $this->hasAny(self::PROFILE_FIELDS) && ! $employee->employeeProfile()->exists()
        );
        $profilePresence = $needsProfile ? 'required' : 'sometimes';

        return [
            'name' => [$accountPresence, 'required', 'string', 'max:255'],
            'email' => [$accountPresence, 'required', 'email', 'max:255', $email],
            'department_id' => [$profilePresence, 'required', 'integer', 'exists:departments,id'],
            'job_title' => [$profilePresence, 'required', 'string', 'max:120'],
            'hire_date' => [$profilePresence, 'required', 'date_format:Y-m-d'],
            'employment_type' => [$profilePresence, 'required', Rule::in(array_keys(EmployeeProfile::EMPLOYMENT_TYPES))],
            'phone' => ['nullable', 'string', 'max:32'],
            'work_location' => ['nullable', 'string', 'max:150'],
            'address' => ['nullable', 'string', 'max:1000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:150'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:32'],
            'employee_code' => ['prohibited'],
            'password' => ['prohibited'],
        ];
    }

    public function profileAttributes(): array
    {
        return Arr::only($this->validated(), self::PROFILE_FIELDS);
    }
}
