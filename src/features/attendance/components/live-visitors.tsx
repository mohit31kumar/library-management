import type { KioskVisitor } from "../kiosk-model";

export function LiveVisitors({ visitors }: { visitors: KioskVisitor[] }) {
  return <div className="live-status-panel">
    <h2>Who&apos;s Inside?</h2>
    <div className="table-container">
      <table>
        <thead><tr><th>Sr.</th><th>Reg. No.</th><th>Name</th></tr></thead>
        <tbody>
          {visitors.length === 0 ? <tr><td colSpan={3} style={{ textAlign: "center", padding: 20 }}>The library is currently empty.</td></tr>
            : visitors.map((person, index) => <tr key={index}><td>{index + 1}</td><td>{person.code}</td><td>{person.name}</td></tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}
