// Pure view model for "Update coming soon". It takes the build record the main process read and returns exactly what
// to show. Nothing is invented: a stage, a time or an estimate that the record does not contain is simply absent.
import { COMING_COPY } from './copy.js';

const pad = value => String(value).padStart(2, '0');

/** 24-hour local time such as 19:49, or an empty string when the instant is not valid. */
export function formatClock24(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createComingModel({ t = key => COMING_COPY[key]?.[0] ?? key } = {}) {
  const fill = (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), t(key));
  function duration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '';
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return fill('comingSecond', { count: seconds });
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return fill('comingMinute', { count: minutes });
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    return rest ? `${fill('comingHour', { count: hours })} ${fill('comingMinute', { count: rest })}` : fill('comingHour', { count: hours });
  }
  return function build(coming) {
    const base = { hidden: false, title: t('comingTitle') };
    if (!coming || typeof coming !== 'object' || ['none', 'published'].includes(coming.state)) return { hidden: true };
    if (coming.state === 'offline') return { ...base, kind: 'offline', message: t('comingOffline') };
    if (coming.state === 'unknown') return { ...base, kind: 'unknown', message: coming.reason === 'RATE_LIMITED' ? t('comingRateLimited') : t('comingUnknown') };
    if (coming.state === 'failed') return { ...base, kind: 'failed', message: t('comingFailed'), build: Number.isInteger(coming.runNumber) ? fill('comingBuildNumber', { number: coming.runNumber }) : '' };
    if (coming.state !== 'building') return { hidden: true };
    const stages = (Array.isArray(coming.stages) ? coming.stages : []).map(stage => ({ id: String(stage.id), name: String(stage.name), job: String(stage.job || ''), state: stage.state, stateLabel: t(`stage-${stage.state}`) }));
    const done = stages.filter(stage => stage.state === 'done').length;
    let estimate = t('comingNoEstimate');
    if (coming.estimate?.overrun) estimate = fill('comingEstimateOver', { count: coming.estimate.basedOn });
    else if (Number.isFinite(coming.estimate?.remainingMs)) estimate = fill('comingEstimateLeft', { time: duration(coming.estimate.remainingMs), count: coming.estimate.basedOn });
    const contents = Array.isArray(coming.contents) ? coming.contents.map(String) : [];
    return {
      ...base, kind: 'building', message: t('comingBuilding'),
      build: Number.isInteger(coming.runNumber) ? fill('comingBuildNumber', { number: coming.runNumber }) : '',
      started: formatClock24(coming.startedAt), elapsed: duration(coming.elapsedMs), estimate,
      stages, progress: stages.length ? { done, total: stages.length } : null,
      contents, contentsNote: contents.length ? '' : t('comingContentsNone'),
      stalled: coming.stalled === true ? fill('comingStalled', { time: duration(coming.stalledForMs) }) : '',
      replaced: coming.replacedPrevious === true ? t('comingReplaced') : '',
    };
  };
}
