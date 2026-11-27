export function PositionStatus({ issues }: { issues: string[] }) {
  if (issues.length === 0) return <p className="position ok">Position OK</p>
  return (
    <ul className="position">
      {issues.map((issue) => (
        <li key={issue}>{issue}</li>
      ))}
    </ul>
  )
}
