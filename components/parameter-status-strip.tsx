import {
  parameterSources,
  type WeaponParameterSnapshot,
  verificationStatusLabels,
} from '@/lib/weapon-parameter-status';

export function ParameterStatusStrip({
  snapshot,
}: {
  snapshot: WeaponParameterSnapshot;
}) {
  return (
    <section
      className="parameter-status"
      aria-label={`Ver. ${snapshot.dataVersion} 参数验证状态`}
    >
      <div className="parameter-status-head">
        <b>参数可信度</b>
        <span>
          参数数据集 {snapshot.dataVersion} · 上游结构化快照暂至{' '}
          {snapshot.upstreamSnapshotVersion}
        </span>
      </div>
      <div className="parameter-status-fields">
        {snapshot.fields.map((field) => {
          const source = field.source
            ? parameterSources[field.source]
            : undefined;
          return (
            <details
              className={`parameter-field ${field.status}`}
              key={field.label}
            >
              <summary title={field.note}>
                <span>
                  {field.label}
                  {field.shortNote ? <small>{field.shortNote}</small> : null}
                </span>
                <b>{verificationStatusLabels[field.status]}</b>
                <i className="parameter-disclosure-icon" aria-hidden="true" />
              </summary>
              <div className="parameter-field-note">
                <p>{field.note}</p>
                {source ? (
                  <small>
                    证据来源：
                    {'url' in source ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${source.label}（在新窗口打开）`}
                      >
                        {source.label}
                      </a>
                    ) : (
                      source.label
                    )}
                    {' · '}核对 {source.checkedAt}
                  </small>
                ) : (
                  <small>
                    证据边界：
                    {field.evidenceNote ?? '当前未绑定可公开复核的单一来源'}
                  </small>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
