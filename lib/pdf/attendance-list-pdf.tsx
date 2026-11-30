import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatWhatsappForList, paginateAttendance } from "@/lib/domain/attendance-list";
import { ilLogoBlackPngBase64 } from "@/lib/pdf-il-logo";

// Quebra linha só entre palavras (sem "Carval-ho", "Cos-metóloga").
Font.registerHyphenationCallback((word) => [word]);

export type AttendancePdfPerson = {
  id: string;
  fullName: string | null;
  whatsapp: string | null;
  profession: string | null;
  specialty: string | null;
};

export type AttendancePdfData = {
  title: string;
  subtitleLines: string[];
  date: string;
  location: string;
  people: AttendancePdfPerson[];
};

// Medidas fixas (em pontos, A4 = 595 x 842) para a paginação ser previsível.
const ROW_HEIGHT = 29;
const BLANK_ROWS = 8;
const FIRST_PAGE_ROWS = 20;
const OTHER_PAGE_ROWS = 25;
// Título da seção (~31pt) + 8 linhas em branco + assinaturas (~60pt), em "linhas" de 29pt.
const BLANK_SECTION_ROWS = Math.ceil((31 + BLANK_ROWS * ROW_HEIGHT + 60) / ROW_HEIGHT);

const ink = "#111111";
const muted = "#555555";
const faint = "#9a9a9a";
const zebra = "#f6f5f2";
const line = "#d6d4cf";

const col = { number: 34, name: 176, profession: 92, whatsapp: 88, signature: 133 };

const styles = StyleSheet.create({
  page: { paddingTop: 34, paddingBottom: 34, paddingHorizontal: 36, fontFamily: "Helvetica", color: ink, fontSize: 9 },
  header: { height: 78, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  logo: { width: 50, height: 62 },
  headerText: { alignItems: "flex-end", maxWidth: 380 },
  eyebrow: { fontSize: 7, letterSpacing: 2.6, color: muted, marginTop: 4, marginBottom: 6 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 18, textAlign: "right" },
  subtitle: { fontSize: 10.5, marginTop: 4, textAlign: "right" },
  rule: { borderBottomWidth: 1.5, borderBottomColor: ink, marginBottom: 14 },
  summary: { height: 44, flexDirection: "row", marginBottom: 14 },
  summaryBox: { flex: 1, backgroundColor: "#f1f0ec", borderWidth: 0.75, borderColor: "#e2e0da", paddingVertical: 6, paddingHorizontal: 8, marginRight: 2 },
  summaryLabel: { fontSize: 6, letterSpacing: 1.6, color: "#666666" },
  summaryValue: { fontFamily: "Helvetica-Bold", fontSize: 9, marginTop: 4, maxLines: 2, textOverflow: "ellipsis" },
  tableHead: { height: 22, flexDirection: "row", alignItems: "center", backgroundColor: ink },
  th: { color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 6.5, letterSpacing: 1.6, paddingHorizontal: 7 },
  row: { height: ROW_HEIGHT, flexDirection: "row", alignItems: "center", borderBottomWidth: 0.75, borderBottomColor: line },
  rowZebra: { backgroundColor: zebra },
  cell: { paddingHorizontal: 7 },
  number: { color: faint, fontSize: 8.5 },
  name: { fontFamily: "Helvetica-Bold", fontSize: 9, maxLines: 2, textOverflow: "ellipsis" },
  profession: { fontSize: 7.8, color: "#444444", maxLines: 2, textOverflow: "ellipsis" },
  phone: { fontSize: 8.2, color: "#333333", letterSpacing: 0.4 },
  signature: { height: ROW_HEIGHT, borderLeftWidth: 0.75, borderLeftColor: line },
  empty: { flex: 1, textAlign: "center", color: "#777777" },
  sectionTitle: { marginTop: 14, paddingBottom: 5, borderBottomWidth: 1.5, borderBottomColor: ink, fontFamily: "Helvetica-Bold", fontSize: 6.5, letterSpacing: 1.6, color: "#444444" },
  footer: { flexDirection: "row", marginTop: 36 },
  footerCell: { flex: 1, borderTopWidth: 1.5, borderTopColor: ink, paddingTop: 4, fontSize: 7.5, color: "#444444" },
  pageNumber: { position: "absolute", bottom: 16, right: 36, fontSize: 6.5, color: faint }
});

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function TableHeader() {
  return (
    <View style={styles.tableHead}>
      <Text style={[styles.th, { width: col.number }]}>Nº</Text>
      <Text style={[styles.th, { width: col.name }]}>NOME</Text>
      <Text style={[styles.th, { width: col.profession }]}>PROFISSÃO</Text>
      <Text style={[styles.th, { width: col.whatsapp }]}>WHATSAPP</Text>
      <Text style={[styles.th, { width: col.signature }]}>ASSINATURA</Text>
    </View>
  );
}

function PersonRow({ person, index }: { person: AttendancePdfPerson; index: number }) {
  return (
    <View style={index % 2 === 1 ? [styles.row, styles.rowZebra] : styles.row} wrap={false}>
      <View style={[styles.cell, { width: col.number }]}><Text style={styles.number}>{pad(index + 1)}</Text></View>
      <View style={[styles.cell, { width: col.name }]}><Text style={styles.name}>{person.fullName ?? ""}</Text></View>
      <View style={[styles.cell, { width: col.profession }]}>
        <Text style={styles.profession}>{person.profession || person.specialty || ""}</Text>
      </View>
      <View style={[styles.cell, { width: col.whatsapp }]}><Text style={styles.phone}>{formatWhatsappForList(person.whatsapp)}</Text></View>
      <View style={[styles.signature, { width: col.signature }]} />
    </View>
  );
}

function BlankSection({ firstNumber }: { firstNumber: number }) {
  return (
    <View wrap={false}>
      <Text style={styles.sectionTitle}>PRESENÇAS NÃO LISTADAS (PREENCHER NO LOCAL)</Text>
      {Array.from({ length: BLANK_ROWS }, (_, index) => (
        <View key={index} style={index % 2 === 0 ? [styles.row, styles.rowZebra] : styles.row}>
          <View style={[styles.cell, { width: col.number }]}><Text style={styles.number}>{pad(firstNumber + index)}</Text></View>
          <View style={{ width: col.name + col.profession + col.whatsapp }} />
          <View style={[styles.signature, { width: col.signature }]} />
        </View>
      ))}
      <View style={styles.footer}>
        <Text style={[styles.footerCell, { marginRight: 24 }]}>Responsável pelo credenciamento</Text>
        <Text style={styles.footerCell}>Total de presentes: ______</Text>
      </View>
    </View>
  );
}

export function AttendanceListDocument({ title, subtitleLines, date, location, people }: AttendancePdfData) {
  const { pages, blankSectionOnNewPage } = paginateAttendance(people.length, {
    firstPageRows: FIRST_PAGE_ROWS,
    otherPageRows: OTHER_PAGE_ROWS,
    blankSectionRows: BLANK_SECTION_ROWS
  });
  const countLabel = `${people.length} ${people.length === 1 ? "profissional" : "profissionais"}`;
  const blankSection = <BlankSection firstNumber={people.length + 1} />;

  return (
    <Document title={`Lista de presença - ${title}`} author="IL Produtos Estéticos" language="pt-BR">
      {pages.map((range, pageIndex) => (
        <Page key={pageIndex} size="A4" style={styles.page}>
          {pageIndex === 0 ? (
            <>
              <View style={styles.header}>
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image src={`data:image/png;base64,${ilLogoBlackPngBase64}`} style={styles.logo} />
                <View style={styles.headerText}>
                  <Text style={styles.eyebrow}>LISTA DE PRESENÇA</Text>
                  <Text style={styles.title}>{title}</Text>
                  {subtitleLines.map((subtitle) => (
                    <Text key={subtitle} style={styles.subtitle}>{subtitle}</Text>
                  ))}
                </View>
              </View>
              <View style={styles.rule} />
              <View style={styles.summary}>
                <SummaryBox label="DATA" value={date} />
                <SummaryBox label="LOCAL" value={location} />
                <SummaryBox label="REALIZAÇÃO" value="IL Produtos Estéticos" />
                <SummaryBox label="CONFIRMADOS" value={countLabel} last />
              </View>
            </>
          ) : null}

          <TableHeader />
          {people.length ? (
            people.slice(range.start, range.end).map((person, offset) => (
              <PersonRow key={person.id} person={person} index={range.start + offset} />
            ))
          ) : (
            <View style={styles.row}><Text style={styles.empty}>Nenhum inscrito confirmado até o momento.</Text></View>
          )}

          {pageIndex === pages.length - 1 && !blankSectionOnNewPage ? blankSection : null}
          <PageNumber />
        </Page>
      ))}
      {blankSectionOnNewPage ? (
        <Page size="A4" style={styles.page}>
          {blankSection}
          <PageNumber />
        </Page>
      ) : null}
    </Document>
  );
}

function SummaryBox({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={last ? [styles.summaryBox, { marginRight: 0 }] : styles.summaryBox}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function PageNumber() {
  return (
    <Text
      style={styles.pageNumber}
      fixed
      render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${pageNumber}/${totalPages}` : "")}
    />
  );
}

export function renderAttendanceListPdf(data: AttendancePdfData) {
  return renderToBuffer(<AttendanceListDocument {...data} />);
}
