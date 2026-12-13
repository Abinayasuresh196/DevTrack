export default function StatusBadge({ status }) {
  return <span className={`application-status application-status--${status?.toLowerCase()}`}>{status}</span>;
}
