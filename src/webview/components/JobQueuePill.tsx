import { h } from 'preact';
import { useState } from 'preact/hooks';
import { QueueJobInfo } from '../../shared/protocol';
import { Icon } from '../icons';

export interface JobQueuePillProps {
  running: QueueJobInfo[];
  queued: QueueJobInfo[];
  onCancelJob: (id: number) => void;
  onCancelAll: () => void;
}

export function JobQueuePill({
  running,
  queued,
  onCancelJob,
  onCancelAll,
}: JobQueuePillProps) {
  const [open, setOpen] = useState(false);
  const total = running.length + queued.length;
  if (total === 0) return null;

  const label =
    queued.length > 0
      ? `${running.length} running, ${queued.length} queued`
      : `${running.length} running`;

  return (
    <div class="queue-pill-wrap" onPointerDown={e => e.stopPropagation()}>
      <button
        type="button"
        id="queue-pill"
        class={`queue-pill${open ? ' open' : ''}`}
        title="Active AI requests — click to inspect or cancel"
        onClick={() => setOpen(o => !o)}
      >
        <span class="queue-dot" />
        <span>{label}</span>
      </button>

      {open && (
        <div id="queue-popover" class="queue-popover" role="dialog" aria-label="Active AI jobs">
          <div class="queue-pop-hd">
            <span>AI Job Queue ({total})</span>
            <button
              type="button"
              class="queue-cancel-all"
              data-queue-cancel-all="1"
              onClick={() => {
                setOpen(false);
                onCancelAll();
              }}
            >
              Cancel all
            </button>
          </div>
          <div class="queue-pop-list">
            {[...running, ...queued].map(job => (
              <div key={job.id} class="queue-pop-row" data-queue-job={job.id}>
                <div class="queue-pop-info">
                  <span class={`queue-badge ${job.status}`}>
                    {job.status === 'running' ? 'Running' : 'Queued'}
                  </span>
                  <span class="queue-job-label">{job.label}</span>
                </div>
                <button
                  type="button"
                  class="queue-job-cancel"
                  data-queue-cancel={job.id}
                  title="Cancel request"
                  onClick={() => onCancelJob(job.id)}
                >
                  <Icon name="x" size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

void h;
