function toMinutes(value) {
  const [h, m] = String(value).slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}
function isInPeriod(minute, start, end) {
  if (start === end) return true;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}
function addMinutes(time, minutes) {
  const total = (toMinutes(time) + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
}
function slotsFor(startTime, duration) {
  return Array.from({ length: duration / 30 }, (_, index) => addMinutes(startTime, index * 30));
}
module.exports = { toMinutes, isInPeriod, addMinutes, slotsFor };
