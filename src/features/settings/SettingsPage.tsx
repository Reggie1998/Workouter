import { useRef, useState } from 'react';
import { useSettingsValue } from '../../hooks/useData';
import { saveSettings } from '../../db/repo';
import { downloadJson, exportBackup, importBackup } from '../../db/backup';
import { MUSCLES, type MuscleId } from '../../domain/muscles';
import { Button, Card, Label, PageHeader, Segmented, Stepper } from '../../ui';

export default function SettingsPage() {
  const s = useSettingsValue();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [showPerMuscle, setShowPerMuscle] = useState(false);

  const setTarget = (m: MuscleId, v: number | undefined) => {
    const next = { ...s.perMuscleTarget };
    if (v === undefined) delete next[m];
    else next[m] = v;
    saveSettings({ perMuscleTarget: next });
  };

  return (
    <>
      <PageHeader title="Settings" back="/" />
      <div className="space-y-4">
        <Card className="space-y-4">
          <div className="font-semibold">Weekly muscle overview</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Primary counts as</Label>
              <Stepper label="primary weight" value={s.primaryWeight} step={0.25} onChange={(v) => saveSettings({ primaryWeight: v })} />
            </div>
            <div>
              <Label>Secondary counts as</Label>
              <Stepper label="secondary weight" value={s.secondaryWeight} step={0.25} onChange={(v) => saveSettings({ secondaryWeight: v })} />
            </div>
            <div className="col-span-2">
              <Label>Green when trained (times/week)</Label>
              <Stepper label="weekly target" value={s.weeklyTargetDefault} step={0.5} min={0.5} onChange={(v) => saveSettings({ weeklyTargetDefault: v })} />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Each workout counts once per muscle: {s.primaryWeight} if any exercise hits it as primary, otherwise {s.secondaryWeight} if it's
            secondary. Red = 0, yellow = below target, green = target reached.
          </p>
          <button className="text-sm text-emerald-400" onClick={() => setShowPerMuscle(!showPerMuscle)}>
            {showPerMuscle ? 'Hide' : 'Set'} per-muscle targets
          </button>
          {showPerMuscle && (
            <ul className="space-y-2">
              {MUSCLES.map((m) => {
                const custom = s.perMuscleTarget[m.id];
                return (
                  <li key={m.id} className="flex items-center gap-2">
                    <span className="w-28 text-sm">{m.label}</span>
                    <Stepper
                      className="flex-1"
                      label={`${m.label} target`}
                      value={custom ?? s.weeklyTargetDefault}
                      step={0.5}
                      min={0.5}
                      onChange={(v) => setTarget(m.id, v)}
                    />
                    <button
                      className="w-12 text-xs text-slate-500 disabled:opacity-30"
                      disabled={custom === undefined}
                      onClick={() => setTarget(m.id, undefined)}
                    >
                      reset
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="font-semibold">General</div>
          <div>
            <Label>Weight unit</Label>
            <Segmented
              value={s.weightUnit}
              onChange={(v) => saveSettings({ weightUnit: v })}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
            />
          </div>
          <div>
            <Label>Week starts on</Label>
            <Segmented
              value={s.weekStart}
              onChange={(v) => saveSettings({ weekStart: v })}
              options={[
                { value: 'monday', label: 'Monday' },
                { value: 'sunday', label: 'Sunday' },
              ]}
            />
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="font-semibold">Data</div>
          <p className="text-xs text-slate-500">
            Everything is stored on this device. Export a backup regularly; importing merges by keeping the newest version of each record
            (the same rule a future server sync will use).
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={async () => {
                const b = await exportBackup();
                downloadJson(b, `workout-backup-${new Date().toISOString().slice(0, 10)}.json`);
              }}
            >
              Export JSON
            </Button>
            <Button onClick={() => fileRef.current?.click()}>Import JSON</Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const n = await importBackup(JSON.parse(await f.text()));
                setMsg(`Imported ${n} records.`);
              } catch (err) {
                setMsg(`Import failed: ${(err as Error).message}`);
              }
            }}
          />
          {msg && <p className="text-sm text-slate-300">{msg}</p>}
        </Card>
      </div>
    </>
  );
}
