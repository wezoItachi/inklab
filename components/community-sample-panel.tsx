import {
  COMMUNITY_SAMPLE_THRESHOLDS,
  getCommunitySampleSummary,
} from '@/lib/community-samples';

const thresholdLabels = [
  [COMMUNITY_SAMPLE_THRESHOLDS.preview, '早期样本'],
  [COMMUNITY_SAMPLE_THRESHOLDS.common, '常见方向'],
  [COMMUNITY_SAMPLE_THRESHOLDS.stable, '稳定样本'],
] as const;

export function CommunitySamplePanel({ weaponId }: { weaponId: string }) {
  const summary = getCommunitySampleSummary(weaponId);
  const previewProgress = Math.min(
    COMMUNITY_SAMPLE_THRESHOLDS.preview,
    summary.uniquePlayerCount,
  );
  const progress =
    (previewProgress / COMMUNITY_SAMPLE_THRESHOLDS.preview) * 100;

  return (
    <section className="community-sample-panel">
      <div className="community-sample-head">
        <div>
          <b>玩家样本尚未开放</b>
          <span>
            {summary.uniquePlayerCount} 位不同玩家 · {summary.sampleCount}{' '}
            份有效配装
          </span>
        </div>
        <em>
          {summary.uniquePlayerCount} / {COMMUNITY_SAMPLE_THRESHOLDS.preview}
        </em>
      </div>
      <progress
        className="community-sample-progress"
        aria-label="距离早期玩家样本门槛"
        max={COMMUNITY_SAMPLE_THRESHOLDS.preview}
        value={previewProgress}
      >
        {progress}%
      </progress>
      <p>
        达到 {COMMUNITY_SAMPLE_THRESHOLDS.preview}{' '}
        位不同玩家后显示“早期样本”。未来会按相似 AP 结构聚类，再提取最多 3
        套代表模板，而不是直接挑三份投稿。
      </p>
      <div className="community-template-slots">
        {[1, 2, 3].map((index) => (
          <div key={index}>
            <b>0{index}</b>
            <span>
              <strong>社区模板待形成</strong>
              <small>需要足够的同版本有效样本</small>
            </span>
          </div>
        ))}
      </div>
      <div className="community-thresholds">
        {thresholdLabels.map(([threshold, label]) => (
          <span key={threshold}>
            <b>{threshold}+</b>
            {label}
          </span>
        ))}
      </div>
      <small>
        外部样本与 INKLAB 内测样本会分别记录来源，不与系统建议混合计数。
      </small>
    </section>
  );
}
