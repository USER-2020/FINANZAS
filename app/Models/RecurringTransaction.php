<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RecurringTransaction extends Model
{
    use HasFactory;

    protected $fillable = ['client_id', 'user_id', 'category_id', 'concept', 'type', 'amount', 'frequency', 'next_date', 'account', 'status', 'notes'];

    protected $casts = ['amount' => 'decimal:2', 'next_date' => 'immutable_date', 'anchor_date' => 'immutable_date'];

    public function scopeForOwner(Builder $query, User $user): Builder
    {
        return $query->where('client_id', $user->client_id)->where('user_id', $user->id);
    }

    public function nextOccurrence(): CarbonImmutable
    {
        $date = $this->next_date;
        $anchor = $this->anchor_date ?? $date;

        $period = match ($this->frequency) {
            'Semanal' => $date->addWeek(),
            'Quincenal' => $date->addDays(15),
            'Mensual' => $date->startOfMonth()->addMonth(),
            'Anual' => $date->startOfMonth()->addYear()->month($anchor->month),
        };

        return in_array($this->frequency, ['Semanal', 'Quincenal'], true)
            ? $period
            : $period->day(min($anchor->day, $period->daysInMonth));
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(PersonalCategory::class, 'category_id');
    }
}
