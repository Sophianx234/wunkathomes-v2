"use client";

import { useState } from "react";
import { updateTourSettings } from "@/actions/admin/settings.action";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DAYS_OF_WEEK = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export default function TourSettingsClient({
  initialDays,
  initialPrice,
}: {
  initialDays: number[];
  initialPrice: number;
}) {
  const [selectedDays, setSelectedDays] = useState<number[]>(initialDays);
  const [tourPrice, setTourPrice] = useState<number>(initialPrice || 50);
  const [isSaving, setIsSaving] = useState(false);

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSave = async () => {
    if (selectedDays.length === 0) {
      toast.error("Please select at least one available day.");
      return;
    }

    setIsSaving(true);
    try {
      await updateTourSettings(selectedDays, tourPrice);
      toast.success("Tour availability updated.");
    } catch {
      toast.error("Failed to update availability.");
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanged =
    JSON.stringify(initialDays.slice().sort()) !== JSON.stringify(selectedDays.slice().sort()) ||
    initialPrice !== tourPrice;

  return (
    <div className="w-full bg-white border border-zinc-200/80 rounded-lg px-4 py-3.5 mb-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1">
          <div className="shrink-0">
            <h2 className="text-xs font-semibold text-zinc-900">Viewing Schedule</h2>
            <p className="text-[11px] text-zinc-500">Days &amp; viewing fee</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((day) => {
              const isSelected = selectedDays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                    isSelected
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <label htmlFor="tourFee" className="text-xs font-medium text-zinc-600 whitespace-nowrap">
              Fee (GH₵)
            </label>
            <Input
              id="tourFee"
              type="number"
              min="0"
              value={tourPrice}
              onChange={(e) => setTourPrice(Number(e.target.value))}
              className="w-24 h-8 text-xs font-mono tabular-nums bg-white border-zinc-200"
            />
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={!hasChanged || isSaving}
            className="h-8 px-3.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white"
          >
            {isSaving ? "Saving..." : "Save Schedule"}
          </Button>
        </div>
      </div>
    </div>
  );
}
