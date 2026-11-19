import { formatWhatsappForList } from "@/lib/domain/attendance-list";

const blankRowCount = 8;

export type AttendancePerson = {
  id: string;
  fullName: string | null;
  whatsapp: string | null;
  profession: string | null;
  specialty: string | null;
};

// Folha A4 da lista de presença (mesmo layout do modelo "Workshop Harmonize Gold").
export function AttendanceSheet({
  title,
  subtitleLines,
  date,
  location,
  countTitle,
  people,
  emptyMessage
}: {
  title: string;
  subtitleLines: Array<string | null>;
  date: string;
  location: string;
  countTitle: string;
  people: AttendancePerson[];
  emptyMessage: string;
}) {
  const countLabel = `${people.length} ${people.length === 1 ? "profissional" : "profissionais"}`;

  return (
    <table className="attendance-page">
      <thead><tr><td className="attendance-page-gap" /></tr></thead>
      <tfoot><tr><td className="attendance-page-gap" /></tr></tfoot>
      <tbody>
        <tr>
          <td className="attendance-sheet">
            <header className="attendance-header">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/il-logo-black.png" alt="IL Produtos Estéticos" className="attendance-logo" />
              <div className="attendance-title">
                <p className="attendance-eyebrow">Lista de presença</p>
                <h1>{title}</h1>
                {subtitleLines.filter(Boolean).map((line) => (
                  <p key={line} className="attendance-subtitle">{line}</p>
                ))}
              </div>
            </header>

            <dl className="attendance-summary">
              <div><dt>Data</dt><dd>{date}</dd></div>
              <div><dt>Local</dt><dd>{location}</dd></div>
              <div><dt>Realização</dt><dd>IL Produtos Estéticos</dd></div>
              <div><dt>{countTitle}</dt><dd>{countLabel}</dd></div>
            </dl>

            <table className="attendance-table">
              <colgroup>
                <col style={{ width: "7%" }} />
                <col style={{ width: "33%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "17%" }} />
                <col style={{ width: "25%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Nº</th>
                  <th>Nome</th>
                  <th>Profissão</th>
                  <th>WhatsApp</th>
                  <th>Assinatura</th>
                </tr>
              </thead>
              <tbody>
                {people.length ? (
                  people.map((person, index) => (
                    <tr key={person.id}>
                      <td className="attendance-number">{String(index + 1).padStart(2, "0")}</td>
                      <td className="attendance-name">{person.fullName}</td>
                      <td className="attendance-muted">{person.profession || person.specialty || ""}</td>
                      <td className="attendance-phone">{formatWhatsappForList(person.whatsapp)}</td>
                      <td className="attendance-signature" />
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="attendance-empty">{emptyMessage}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <p className="attendance-section-title">Presenças não listadas (preencher no local)</p>
            <table className="attendance-table attendance-blank">
              <colgroup>
                <col style={{ width: "7%" }} />
                <col style={{ width: "68%" }} />
                <col style={{ width: "25%" }} />
              </colgroup>
              <tbody>
                {Array.from({ length: blankRowCount }, (_, index) => (
                  <tr key={index}>
                    <td className="attendance-number">{String(people.length + index + 1).padStart(2, "0")}</td>
                    <td />
                    <td className="attendance-signature" />
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="attendance-footer">
              <div><span>Responsável pelo credenciamento</span></div>
              <div><span>Total de presentes: ______</span></div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export const attendanceStyles = `
  @page { size: A4; margin: 0; }
  .attendance-root { min-height: 100vh; background: #e9e7e2; color: #111; padding-bottom: 32px;
    font-family: Inter, "Helvetica Neue", Arial, sans-serif; }
  .attendance-toolbar { position: sticky; top: 0; z-index: 10; background: #fff; border-bottom: 1px solid #ddd; padding: 12px 16px; }
  .attendance-toolbar-inner { max-width: 210mm; margin: 0 auto; display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; justify-content: space-between; }
  .attendance-filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; }
  .attendance-filters label { display: grid; gap: 4px; font-size: 12px; font-weight: 600; color: #444; }
  .attendance-filters select { min-height: 44px; border: 1px solid #ccc; border-radius: 6px; padding: 0 10px; background: #fff; font-size: 14px; }
  .attendance-hint { max-width: 210mm; margin: 8px auto 0; font-size: 12px; color: #555; }

  .attendance-page { width: 210mm; margin: 24px auto 0; border-collapse: collapse; background: #fff; box-shadow: 0 2px 16px rgba(0,0,0,.12); }
  .attendance-page-gap { height: 12mm; padding: 0; }
  .attendance-sheet { padding: 0 13mm; vertical-align: top; }

  .attendance-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 8mm; border-bottom: 2px solid #111; }
  .attendance-logo { height: 26mm; width: auto; }
  .attendance-title { text-align: right; }
  .attendance-eyebrow { font-size: 10px; letter-spacing: .32em; text-transform: uppercase; color: #555; margin: 4mm 0 2mm; }
  .attendance-title h1 { font-size: 26px; font-weight: 800; line-height: 1.15; margin: 0; }
  .attendance-subtitle { font-size: 15px; margin: 2mm 0 0; color: #222; }

  .attendance-summary { display: grid; grid-template-columns: 1.25fr 1.1fr 1fr 0.85fr; gap: 2px; margin: 6mm 0; }
  .attendance-summary div { background: #f1f0ec; border: 1px solid #e2e0da; padding: 3mm 3.5mm; }
  .attendance-summary dt { font-size: 9px; letter-spacing: .24em; text-transform: uppercase; color: #666; }
  .attendance-summary dd { margin: 1.5mm 0 0; font-size: 12px; font-weight: 700; line-height: 1.35; }

  .attendance-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 12.5px; }
  .attendance-table thead th { background: #111; color: #fff; text-align: left; font-size: 9.5px; font-weight: 700;
    letter-spacing: .2em; text-transform: uppercase; padding: 3mm 3mm; }
  .attendance-table tbody tr { break-inside: avoid; page-break-inside: avoid; }
  .attendance-table tbody tr:nth-child(even) { background: #f6f5f2; }
  .attendance-table td { height: 11.5mm; padding: 1mm 3mm; border-bottom: 1px solid #d6d4cf; vertical-align: middle; }
  .attendance-number { color: #9a9a9a; font-family: "SFMono-Regular", Consolas, monospace; font-size: 12px; }
  .attendance-name { font-weight: 700; }
  .attendance-muted { color: #444; font-size: 11.5px; }
  .attendance-phone { font-family: "SFMono-Regular", Consolas, monospace; font-size: 11.5px; color: #333; white-space: nowrap; }
  .attendance-signature { border-left: 1px solid #d6d4cf; }
  .attendance-empty { text-align: center; color: #777; }
  .attendance-section-title { margin: 7mm 0 0; padding-bottom: 2mm; border-bottom: 2px solid #111; font-size: 9.5px; font-weight: 700;
    letter-spacing: .2em; text-transform: uppercase; color: #444; break-after: avoid; }
  .attendance-blank tbody tr:nth-child(odd) { background: #f6f5f2; }
  .attendance-blank tbody tr:nth-child(even) { background: transparent; }

  .attendance-footer { display: grid; grid-template-columns: 1fr 1fr; gap: 12mm; margin-top: 18mm; break-inside: avoid; }
  .attendance-footer div { border-top: 2px solid #111; padding-top: 2mm; font-size: 11px; color: #444; }

  @media print {
    html, body { background: #fff !important; }
    .attendance-root { background: #fff; padding: 0; min-height: 0; }
    .attendance-toolbar { display: none; }
    .attendance-page { margin: 0; box-shadow: none; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
  @media screen and (max-width: 820px) {
    .attendance-page { width: 100%; }
    .attendance-sheet { padding: 0 16px; }
    .attendance-summary { grid-template-columns: repeat(2, 1fr); }
  }
`;
