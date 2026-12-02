import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { NdaDocument, Run, RunStyle } from "@/lib/nda";

/**
 * Line spacing in points (about 1.45 x the 10.5pt body text). This react-pdf
 * version spaces a unitless lineHeight far too widely, and a lineHeight on the
 * Page pushes the fixed page number off the page, so it is set on text styles.
 */
const LINE_HEIGHT = "15pt";

const styles = StyleSheet.create({
  page: { paddingVertical: 56, paddingHorizontal: 64, fontFamily: "Times-Roman", fontSize: 10.5 },
  text: { lineHeight: LINE_HEIGHT },
  title: { fontFamily: "Times-Bold", fontSize: 16, textAlign: "center", marginBottom: 12 },
  paragraph: { marginBottom: 10, lineHeight: LINE_HEIGHT },
  heading: { fontFamily: "Times-Bold", marginBottom: 2 },
  coverSection: { marginBottom: 10 },
  bold: { fontFamily: "Times-Bold" },
  missing: { color: "#888888" },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: "#999999", marginBottom: 12 },
  row: { flexDirection: "row" },
  cell: { flex: 1, minHeight: 26, padding: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#999999" },
  labelCell: { flex: 0.7 },
  headerCell: { fontFamily: "Times-Bold", textAlign: "center" },
  term: { marginBottom: 8, lineHeight: LINE_HEIGHT },
  attribution: { fontSize: 8.5, color: "#666666", marginTop: 12 },
  pageNumber: { position: "absolute", bottom: 28, left: 0, right: 0, textAlign: "center", fontSize: 8.5, color: "#666666" },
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

/** The NDA as a PDF document, drawn from the same model as the HTML preview. */
export function NdaPdf({ doc }: { doc: NdaDocument }) {
  return (
    <Document title={doc.title} author="Prelegal" subject="Mutual Non-Disclosure Agreement">
      <Page size="LETTER" style={styles.page}>
        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          fixed
        />
        <Text style={styles.title}>{doc.title}</Text>
        <Text style={styles.paragraph}>
          <Runs runs={doc.intro} />
        </Text>

        {doc.coverSections.map((section) => (
          <View key={section.heading} style={styles.coverSection} wrap={false}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.text}>
              <Runs runs={section.runs} />
            </Text>
          </View>
        ))}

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
                <Text style={styles.cell}>{row.party1}</Text>
                <Text style={styles.cell}>{row.party2}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.title} break>
          {doc.termsTitle}
        </Text>
        {doc.terms.map((term) => (
          <Text key={term.number} style={styles.term}>
            {term.number}. <Text style={styles.bold}>{term.heading}</Text>. <Runs runs={term.runs} />
          </Text>
        ))}
        <Text style={styles.attribution}>{doc.attribution}</Text>
      </Page>
    </Document>
  );
}
