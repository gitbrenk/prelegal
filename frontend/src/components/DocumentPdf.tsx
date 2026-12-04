import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { DRAFT_NOTICE } from "@/lib/disclaimer";
import type { RenderedDocument } from "@/lib/document";
import { isSectionTitle, type Clause, type Run, type RunStyle } from "@/lib/template";

/**
 * Line spacing in points (about 1.45 x the 10.5pt body text). This react-pdf
 * version spaces a unitless lineHeight far too widely, and a lineHeight on the
 * Page pushes the fixed page number off the page, so it is set on text styles.
 */
const LINE_HEIGHT = "15pt";
const INDENT = 18;

const styles = StyleSheet.create({
  page: { paddingVertical: 56, paddingHorizontal: 64, fontFamily: "Times-Roman", fontSize: 10.5 },
  text: { lineHeight: LINE_HEIGHT },
  title: { fontFamily: "Times-Bold", fontSize: 16, textAlign: "center", marginBottom: 12 },
  paragraph: { marginBottom: 10, lineHeight: LINE_HEIGHT },
  bold: { fontFamily: "Times-Bold" },
  missing: { color: "#888888" },
  keyTerms: { borderTopWidth: 1, borderColor: "#cccccc", marginBottom: 14 },
  keyTerm: { flexDirection: "row", paddingVertical: 5, borderBottomWidth: 1, borderColor: "#cccccc" },
  keyTermLabel: { width: 150, fontFamily: "Times-Bold", lineHeight: LINE_HEIGHT },
  keyTermValue: { flex: 1, lineHeight: LINE_HEIGHT },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: "#999999", marginBottom: 12 },
  row: { flexDirection: "row" },
  cell: { flex: 1, minHeight: 26, padding: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#999999" },
  labelCell: { flex: 0.7 },
  headerCell: { fontFamily: "Times-Bold", textAlign: "center" },
  section: { fontFamily: "Times-Bold", marginTop: 6, marginBottom: 4 },
  clause: { marginBottom: 6, lineHeight: LINE_HEIGHT },
  attribution: { fontSize: 8.5, color: "#666666", marginTop: 12 },
  pageNumber: { position: "absolute", bottom: 28, left: 0, right: 0, textAlign: "center", fontSize: 8.5, color: "#666666" },
  draftNotice: { position: "absolute", bottom: 40, left: 0, right: 0, textAlign: "center", fontSize: 8, color: "#a16207" },
});

const RUN_STYLE: Record<RunStyle, (typeof styles)[keyof typeof styles] | undefined> = {
  bold: styles.bold,
  field: undefined,
  missing: styles.missing,
  ref: styles.bold,
};

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => (
    <Text key={i} style={run.style ? RUN_STYLE[run.style] : undefined}>
      {run.text}
    </Text>
  ));
}

function ClauseBlock({ clause, depth }: { clause: Clause; depth: number }) {
  const isSection = depth === 0 && isSectionTitle(clause);
  return (
    <View style={{ marginLeft: depth === 0 ? 0 : INDENT }}>
      {isSection ? (
        <Text style={styles.section} minPresenceAhead={40}>
          {clause.label} {clause.heading}
        </Text>
      ) : (
        <Text style={styles.clause}>
          <Text style={styles.bold}>{clause.label} </Text>
          {clause.heading && <Text style={styles.bold}>{clause.heading}. </Text>}
          <Runs runs={clause.runs} />
        </Text>
      )}
      {clause.children.map((child, i) => (
        <ClauseBlock key={i} clause={child} depth={depth + 1} />
      ))}
    </View>
  );
}

/** The document as a PDF, drawn from the same model as the HTML preview. */
export function DocumentPdf({ doc }: { doc: RenderedDocument }) {
  return (
    <Document title={doc.title} author="Prelegal" subject={doc.title}>
      <Page size="LETTER" style={styles.page}>
        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          fixed
        />
        <Text style={styles.draftNotice} fixed>
          {DRAFT_NOTICE}
        </Text>
        <Text style={styles.title}>{doc.title}</Text>
        <Text style={styles.paragraph}>
          <Runs runs={doc.intro} />
        </Text>

        <View style={styles.keyTerms}>
          {doc.keyTerms.map((term) => (
            <View key={term.label} style={styles.keyTerm} wrap={false}>
              <Text style={styles.keyTermLabel}>{term.label}</Text>
              <Text style={styles.keyTermValue}>
                <Runs runs={[term.value]} />
              </Text>
            </View>
          ))}
        </View>

        <View wrap={false}>
          <Text style={styles.paragraph}>{doc.signatureIntro}</Text>
          <View style={styles.table}>
            <View style={styles.row}>
              <Text style={[styles.cell, styles.labelCell]} />
              {doc.signatureColumns.map((column) => (
                <Text key={column} style={[styles.cell, styles.headerCell]}>
                  {column}
                </Text>
              ))}
            </View>
            {doc.signatureRows.map((row) => (
              <View key={row.label} style={styles.row}>
                <Text style={[styles.cell, styles.labelCell, styles.bold]}>{row.label}</Text>
                {row.values.map((value, i) => (
                  <Text key={i} style={styles.cell}>
                    {value}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.title} break>
          {doc.termsTitle}
        </Text>
        {doc.terms.map((clause, i) => (
          <ClauseBlock key={i} clause={clause} depth={0} />
        ))}
        <Text style={styles.attribution}>{doc.disclaimer}</Text>
        <Text style={styles.attribution}>{doc.attribution}</Text>
      </Page>
    </Document>
  );
}
