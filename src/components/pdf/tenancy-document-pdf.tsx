import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import { buildTenancyAgreementData } from '@/lib/tenancy-agreement';

const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 48,
    fontFamily: 'Helvetica',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  company: {
    fontSize: 10,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 2,
    color: '#71717A',
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#E4E4E7',
    paddingBottom: 8,
    color: '#18181B',
  },
  body: {
    fontSize: 10,
    lineHeight: 1.6,
    color: '#18181B',
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: '#18181B',
    marginTop: 12,
    marginBottom: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F4F4F5',
  },
  paragraph: {
    marginBottom: 8,
  },
  bold: {
    fontWeight: 700,
  },
  signatures: {
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E4E4E7',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sigCol: {
    width: '45%',
  },
  sigTitle: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#A1A1AA',
    letterSpacing: 1,
    marginBottom: 20,
  },
  sigLine: {
    borderBottomWidth: 1,
    borderBottomColor: '#D4D4D8',
    paddingBottom: 8,
  },
  sigName: {
    fontSize: 11,
    fontWeight: 700,
  },
  sigMeta: {
    fontSize: 9,
    color: '#A1A1AA',
    marginTop: 10,
    lineHeight: 1.5,
  },
});

export default function TenancyDocumentPDF({ selectedActivation }: any) {
  const agreement = buildTenancyAgreementData({
    tenantName: selectedActivation?.user?.name,
    propertyName: selectedActivation?.lease?.propertyName,
    propertyLocation: selectedActivation?.lease?.propertyLocation,
    unitNumber: selectedActivation?.lease?.unitNumber,
    startDate: selectedActivation?.lease?.startDate,
    endDate: selectedActivation?.lease?.endDate,
    monthlyRent: selectedActivation?.lease?.monthlyRent,
    durationMonths: selectedActivation?.lease?.durationMonths,
    depositAmount: selectedActivation?.lease?.depositAmount,
    totalRentAmount: selectedActivation?.lease?.totalRentAmount,
    boreholeWaterRate: selectedActivation?.lease?.boreholeWaterRate,
    compoundCleaningRate: selectedActivation?.lease?.compoundCleaningRate,
    hasSmartLock: selectedActivation?.lease?.hasSmartLock,
    gracePeriodDays: selectedActivation?.lease?.gracePeriodDays,
  });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        
        <View style={styles.header}>
          <Text style={styles.company}>{agreement.landlordName}</Text>
          <Text style={styles.title}>Tenancy Agreement</Text>
        </View>

        <View style={styles.body}>
          <Text style={styles.paragraph}>{agreement.intro}</Text>

          {agreement.sections.map((section, idx) => (
            <View key={section.heading || idx}>
              {section.heading && (
                <Text style={styles.sectionHeading}>{section.heading}</Text>
              )}
              {section.clauses.map((clause) => (
                <Text key={clause.id} style={styles.paragraph}>
                  <Text style={styles.bold}>{clause.id} </Text>
                  {clause.text}
                </Text>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.signatures} wrap={false}>
          <View style={styles.sigCol}>
            <Text style={styles.sigTitle}>Landlord Signature</Text>
            <View style={styles.sigLine}>
              <Text style={styles.sigName}>WUNKAT ENTERPRISE</Text>
            </View>
            <Text style={styles.sigMeta}>Verified System Counter-Signature</Text>
          </View>
          
          <View style={styles.sigCol}>
            <Text style={styles.sigTitle}>Tenant E-Signature</Text>
            <View style={styles.sigLine}>
              <Text style={styles.sigName}>{selectedActivation?.lease?.signatureAudit?.typedName || selectedActivation?.user?.name || "Tenant"}</Text>
            </View>
            <Text style={styles.sigMeta}>Date: {selectedActivation?.lease?.signatureAudit?.signedAt || "Pending"}</Text>
            <Text style={styles.sigMeta}>IP Addr: {selectedActivation?.lease?.signatureAudit?.ipAddress || "N/A"}</Text>
          </View>
        </View>

      </Page>
    </Document>
  );
}
