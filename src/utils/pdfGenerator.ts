import { jsPDF } from 'jspdf';
import {
  ConsentSession,
  FormId,
  MRI_CLINICAL_QUESTIONS,
  MRI_IMPLANT_ITEMS,
  MRI_INITIAL_ITEMS,
  MRI_STAFF_ITEMS,
} from '../types/consent';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import { calculateEgfr, formatDateTimeDDMMYYYY, formatESignMethodLabel } from './rules';

function getLanguageEnglishName(code: string): string {
  return LANGUAGE_OPTIONS.find((l) => l.code === code)?.englishName || code;
}

function addFooter(
  doc: jsPDF,
  session: ConsentSession,
  formId: FormId,
  pageWidth: number,
  pageHeight: number
) {
  const langName = getLanguageEnglishName(session.patientLanguage || session.explanation.language);
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(180);
    doc.line(14, pageHeight - 16, pageWidth - 14, pageHeight - 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(70);
    doc.text(
      session.eSignature?.method === 'technician_submit'
        ? 'Technician Verified MRI Safety Checklist'
        : `Animated video explanation in ${langName}`,
      14,
      pageHeight - 10
    );
    doc.text(
      `UHID: ${session.demographics.uhid} | Version v${session.version} | Page ${p} of ${totalPages}`,
      pageWidth - 14,
      pageHeight - 10,
      { align: 'right' }
    );
  }
}

function tryAddPngSignature(
  doc: jsPDF,
  dataUrl: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!dataUrl || !dataUrl.startsWith('data:image/png')) return;
  try {
    doc.addImage(dataUrl, 'PNG', x, y, w, h);
  } catch {
    // Ignore unsupported image payload
  }
}

function drawSignatureOnlyBlock(doc: jsPDF, session: ConsentSession, x: number, y: number, label: string): number {
  const sig = session.eSignature;
  doc.setDrawColor(60);
  doc.rect(x, y, 90, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30);
  doc.text(label, x + 2, y + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  if (sig) {
    doc.text(`Signed by: ${sig.signerName} (${sig.signedAtDisplay})`, x + 2, y + 9.5);
    doc.text(`Method: ${formatESignMethodLabel(sig.method)}`, x + 2, y + 13.8);
    if (sig.signatureSkipped) {
      doc.setFontSize(7.5);
      doc.text('Tablet Pen signature skipped (Patient unable to sign)', x + 2, y + 20);
    } else {
      tryAddPngSignature(doc, sig.signatureDataUrl, x + 4, y + 15, 42, 9.5);
    }
  } else {
    doc.text('Pending e-Signature', x + 2, y + 11);
  }
  return y + 30;
}

export function buildFormPdf(session: ConsentSession, formId: FormId): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 22) {
      doc.addPage();
      y = 14;
    }
  };

  const writeWrapped = (text: string, fontSize = 9.5, bold = false, gap = 4.5) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(25);
    const lines = doc.splitTextToSize(text, contentWidth);
    ensureSpace(lines.length * gap + 2);
    doc.text(lines, margin, y);
    y += lines.length * gap;
  };

  if (formId === 'A') {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('RADIOLOGY DEPARTMENT', pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(11);
    doc.text('Consent for Contrast Procedure (CT / X-Ray)', pageWidth / 2, y, { align: 'center' });
    y += 5;

    // Boxed header fields
    doc.setDrawColor(50);
    doc.rect(margin, y, contentWidth, 24);
    doc.line(margin, y + 8, pageWidth - margin, y + 8);
    doc.line(margin, y + 16, pageWidth - margin, y + 16);
    doc.line(margin + 60, y, margin + 60, y + 24);
    doc.line(margin + 125, y, margin + 125, y + 24);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`UHID No.: ${session.demographics.uhid}`, margin + 2, y + 5.2);
    doc.text(`Bill No.: ${session.demographics.billNo}`, margin + 62, y + 5.2);
    doc.text(`Contact No.: ${session.demographics.contactNo}`, margin + 127, y + 5.2);

    doc.text(`Patient's Name: ${session.demographics.name}`, margin + 2, y + 13.2);
    doc.text(`Age: ${session.demographics.age} yrs`, margin + 62, y + 13.2);
    doc.text(`Sex: ${session.demographics.sex}`, margin + 127, y + 13.2);

    doc.text(`Weight: ${session.demographics.weight}`, margin + 2, y + 21.2);
    const egfr = calculateEgfr({
      serumCreatinine: session.demographics.serumCreatinine,
      age: session.demographics.age,
      sex: session.demographics.sex,
      heightCm: session.demographics.heightCm,
    });
    const egfrSuffix =
      egfr && !egfr.needsHeightForPediatric ? ` | eGFR: ${egfr.value.toFixed(1)}` : '';
    doc.text(
      `Serum Creatinine: ${session.demographics.serumCreatinine} mg/dL${egfrSuffix}`,
      margin + 62,
      y + 21.2
    );
    y += 29;

    writeWrapped(`Relevant Clinical History: ${session.formA.relevantClinicalHistory || '-'}`, 9, false, 4.2);
    y += 1.5;
    writeWrapped(`Previous Radiological Scans (if any): ${session.formA.previousRadiologicalScans || '-'}`, 9, false, 4.2);
    y += 1.5;
    writeWrapped(`Examination Requested: ${session.formA.examinationRequested || '-'}   |   Ref. by Doctor: ${session.formA.refByDoctor || '-'}`, 9, false, 4.2);
    y += 3;

    writeWrapped(
      'All Radiological Investigation requiring contrast media carry a risk of endangering the health / life of the patient. The risk is due to adverse effects of contrast - media and procedure and these are as follows: 1. Allergoid skin reactions like rash, itching and formation of weals etc. 2. Mild general reactions like nausea, itching, warmth, sneezing, yawning, tickling in throat, urge to cough, tinnitus. 3. Severe general reactions like vomiting, generalised urticaria, pruritus, sneezing, unconsciousness, bronchospasm, arrhythmia, cardiovascular shock, hypotension and death. 4. Complications specific to the procedure.',
      8.8,
      false,
      4.1
    );
    y += 3;

    const effectiveSigner = session.signer.signerName || session.demographics.name;
    writeWrapped(
      `I ${effectiveSigner} ${session.formA.relationPrefix} ${session.formA.relativeName || '___________'}, Address ${session.formA.address || '___________'}, hereby consent to undergo ${session.formA.investigationName || '___________'} investigations involving use of contrast medium ${session.formA.contrastMediumName || '___________'} for self or the Patient ${session.demographics.name} (Name of the Patient).`,
      9,
      false,
      4.3
    );
    y += 2;

    writeWrapped('Notes: IV Contrast Studies require - 4hrs fasting. If patient requires anaesthesia - 6hrs fasting.', 9, true, 4.2);
    y += 2;

    writeWrapped('Safety Screening Questionaire:', 9.5, true, 4.5);
    const pregText =
      session.demographics.sex === 'Male'
        ? 'Not applicable (Male)'
        : session.formA.pregnancyPossibility || 'Not answered';
    writeWrapped(`1. Is there any possibility that you might be pregnant?  [ ${pregText} ]`, 9, false, 4.2);
    const allergyDetail =
      session.formA.drugAllergies === 'Yes' && session.formA.drugAllergiesSpecify
        ? ` (${session.formA.drugAllergiesSpecify})`
        : '';
    writeWrapped(`2. Any drug allergies?  [ ${session.formA.drugAllergies || 'Not answered'}${allergyDetail} ]`, 9, false, 4.2);
    const fastingDetail =
      session.formA.fastingStatus === 'Yes' && session.formA.fastingDuration
        ? ` (${session.formA.fastingDuration})`
        : '';
    writeWrapped(
      `3. Fasting completed before procedure?  [ ${session.formA.fastingStatus || 'Not answered'}${fastingDetail} ]`,
      9,
      false,
      4.2
    );
    y += 2;

    writeWrapped(
      'The above mentioned adverse effects of contrast medium have been explained to me. I acknowledge and appreciate the seriousness of the examination / procedure. Inspite of the above mentioned risks, I, in my full sense and orientation give consent to the above examination to facilitate the diagnosis. I also empower the doctors attending, to start any intensive life saving procedure, should any of the adverse reactions set in. I shall not hold the institute, its staff and / or doctors responsible for any consequences arising out of and in the course of such procedure.',
      8.8,
      false,
      4.1
    );
    y += 2;

    if (session.signer.surrogateConsentReason) {
      writeWrapped(
        `Where applicable, please mention the reason for taking surrogate consent: ${session.signer.surrogateConsentReason}`,
        9,
        false,
        4.2
      );
      y += 2;
    }

    ensureSpace(55);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `1. Witness 1: ${session.formA.witness1Name || '____________'} (${session.formA.witness1Timestamp ? formatDateTimeDDMMYYYY(session.formA.witness1Timestamp) : '-'})`,
      margin,
      y
    );
    tryAddPngSignature(doc, session.formA.witness1SignatureDataUrl, margin + 120, y - 4, 34, 8);
    y += 7;
    doc.text(
      `2. Witness 2: ${session.formA.witness2Name || '____________'} (${session.formA.witness2Timestamp ? formatDateTimeDDMMYYYY(session.formA.witness2Timestamp) : '-'})`,
      margin,
      y
    );
    tryAddPngSignature(doc, session.formA.witness2SignatureDataUrl, margin + 120, y - 4, 34, 8);
    y += 7;

    const relationText = session.signer.isSurrogate
      ? session.signer.guardianRelationship || 'Parent / Legal Guardian'
      : session.formA.natureOfRelation || 'Self';
    doc.text(`Nature of Relation: ${relationText}`, margin, y);
    y += 5;

    drawSignatureOnlyBlock(
      doc,
      session,
      margin,
      y,
      'Signature of Patient / or Signature of next of kin (Parent / Legal Guardian)'
    );

    // Doctor's Note and Signature (if any) box on right
    doc.setDrawColor(60);
    doc.rect(margin + 96, y, 86, 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text("Doctor's Note and Signature (if any)", margin + 98, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Note (if any): ${(session.formA.doctorNote || 'None').slice(0, 44)}`, margin + 98, y + 9.5);
    tryAddPngSignature(doc, session.formA.doctorSignatureDataUrl, margin + 98, y + 11.5, 38, 9);
    doc.text(
      `Date & Time: ${session.formA.doctorDateTime ? formatDateTimeDDMMYYYY(session.formA.doctorDateTime) : '-'}`,
      margin + 98,
      y + 24
    );
  } else if (formId === 'B') {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('RADIOLOGY DEPARTMENT', pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(11);
    doc.text('MRI SAFETY CHECKLIST', pageWidth / 2, y, { align: 'center' });
    y += 6;

    doc.setDrawColor(60);
    doc.rect(margin, y, contentWidth, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Patient Details - Name: ${session.demographics.name}`, margin + 2, y + 5);
    doc.text(`Age / Sex: ${session.demographics.age} yrs / ${session.demographics.sex}`, margin + 105, y + 5);
    doc.text(`UHID: ${session.demographics.uhid}`, margin + 2, y + 11);
    doc.text(`Procedure: ${session.formB.procedure || '-'}`, margin + 65, y + 11);
    y += 18;

    const drawChecklistRow = (label: string, ans: string, rowNum?: string) => {
      const colYesX = pageWidth - margin - 26;
      const colNoX = pageWidth - margin - 13;
      const textWidth = contentWidth - 32;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const lines = doc.splitTextToSize(rowNum ? `${rowNum}  ${label}` : label, textWidth);
      const rowHeight = Math.max(5.5, lines.length * 3.8 + 1.5);
      ensureSpace(rowHeight + 1);
      doc.setDrawColor(200);
      doc.rect(margin, y, contentWidth, rowHeight);
      doc.line(colYesX, y, colYesX, y + rowHeight);
      doc.line(colNoX, y, colNoX, y + rowHeight);
      doc.text(lines, margin + 2, y + 3.8);
      doc.setFont('helvetica', 'bold');
      doc.text(ans === 'Yes' ? '[X]' : '[ ]', colYesX + 3.5, y + 3.8);
      doc.text(ans === 'No' ? '[X]' : '[ ]', colNoX + 3.5, y + 3.8);
      y += rowHeight;
    };

    const drawHeaderRow = (title: string) => {
      ensureSpace(7);
      doc.setFillColor(238, 242, 247);
      doc.setDrawColor(160);
      doc.rect(margin, y, contentWidth, 6, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(20);
      doc.text(title, margin + 2, y + 4.2);
      doc.text('Yes', pageWidth - margin - 23, y + 4.2);
      doc.text('No', pageWidth - margin - 10, y + 4.2);
      y += 6;
    };

    drawHeaderRow('Preliminary Checklist');
    MRI_INITIAL_ITEMS.forEach((item, idx) => {
      drawChecklistRow(item, session.formB.initialChecks[idx] || '', String(idx + 1));
    });

    drawHeaderRow('Check if the patient have any of these');
    MRI_IMPLANT_ITEMS.forEach((item, idx) => {
      drawChecklistRow(item, session.formB.implantChecks[idx] || '');
    });

    drawHeaderRow('Clinical Safety Questions');
    MRI_CLINICAL_QUESTIONS.forEach((item, idx) => {
      drawChecklistRow(item, session.formB.clinicalQuestions[idx] || '');
    });

    drawHeaderRow('MRI Suite & Metal Screening (Staff Items)');
    MRI_STAFF_ITEMS.forEach((item, idx) => {
      drawChecklistRow(item, session.formB.staffChecks[idx] || '');
    });

    y += 4;
    writeWrapped(
      'I have verified the above Information. As MRI has a very strong magnetic field that may be hazardous to individuals entering the MR room if they have certain metallic, electronic, magnetic, or mechanical implants, devices or object, it has been ensured that all metallic objects are removed before entering into MRI.',
      8.5,
      false,
      3.9
    );
    y += 3;
    writeWrapped('MRI Patient Declaration & Voluntary Consent', 9, true, 4.2);
    const mriEffectiveSigner = session.signer.signerName || session.demographics.name;
    writeWrapped(
      `I ${mriEffectiveSigner} hereby declare that the ${session.formB.procedure || 'MRI'} MRI scan for ${session.demographics.name} (UHID: ${session.demographics.uhid}) has been explained to me in a language I understand. I have disclosed any pacemaker, metal implant, surgical clips, cochlear implant, or other electronic device, as well as pregnancy, kidney disease, liver disease, asthma, epilepsy, allergies, claustrophobia, or previous reactions to MRI contrast. I understand that jewellery, watches, and all metallic objects must be removed before entering the MRI room, that the scan takes approximately 45 minutes to 1 hour with loud knocking sounds (for which ear protection will be provided), and that gadolinium contrast—if required—carries mild or rarely serious allergic reaction risks. Undergoing MRI is voluntary, I have the right to withdraw consent before the examination, and I sign willingly to undergo this procedure.`,
      8.3,
      false,
      3.8
    );
    if (session.signer.surrogateConsentReason) {
      y += 1.5;
      writeWrapped(
        `Reason for taking surrogate consent: ${session.signer.surrogateConsentReason}`,
        8.5,
        false,
        3.9
      );
    }
    y += 3;
    ensureSpace(30);
    if (session.eSignature?.method === 'technician_submit') {
      doc.setDrawColor(60);
      doc.rect(margin, y, 90, 26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Submission Status', margin + 2, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Submitted directly by Technician.', margin + 2, y + 10.5);
      doc.text(`Submitted at: ${session.eSignature.signedAtDisplay}`, margin + 2, y + 15.5);
    } else {
      drawSignatureOnlyBlock(doc, session, margin, y, 'Signature of Patient / Parent / Legal Guardian');
    }

    doc.setDrawColor(60);
    doc.rect(margin + 96, y, 86, 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Verified By: Technician Name & Tablet Pen Sign', margin + 98, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`${session.formB.verifiedByTechnician || '-'}`, margin + 98, y + 9.5);
    tryAddPngSignature(doc, session.formB.technicianSignatureDataUrl, margin + 98, y + 11.5, 38, 9);
    doc.text(
      `Date & Time: ${session.formB.verifiedDateTime ? formatDateTimeDDMMYYYY(session.formB.verifiedDateTime) : '-'}`,
      margin + 98,
      y + 24
    );
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('DEPARTMENT OF RADIOLOGY AND IMAGING SCIENCES', pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(10.5);
    doc.text('CONSENT FOR ANESTHESIA / ANALGESIA / SEDATION (CONSCIOUS SEDATION FORM)', pageWidth / 2, y, {
      align: 'center',
    });
    y += 6;

    doc.setDrawColor(50);
    doc.rect(margin, y, contentWidth, 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text(`Date: ${session.formC.date}`, margin + 2, y + 5.5);
    doc.text(`UHID: ${session.demographics.uhid}`, margin + 62, y + 5.5);
    doc.text(`Phone no.: ${session.demographics.contactNo}`, margin + 122, y + 5.5);

    doc.text(`Name: ${session.demographics.name}`, margin + 2, y + 12);
    doc.text(`Age / Sex: ${session.demographics.age} yrs / ${session.demographics.sex}`, margin + 85, y + 12);
    doc.text(`Weight: ${session.demographics.weight}`, margin + 145, y + 12);

    doc.text(`Referred Doctor: ${session.formC.referredDoctor || '-'}`, margin + 2, y + 18.5);
    doc.text(`Referred Hospital Name: ${session.formC.referredHospitalName || '-'}`, margin + 95, y + 18.5);

    doc.text(`Study Name: ${session.formC.studyName || '-'}`, margin + 2, y + 25);
    y += 34;

    writeWrapped(`Relevant clinical history: ${session.formC.relevantClinicalHistory || '-'}`, 9, false, 4.3);
    y += 4;

    writeWrapped(
      'Here by consent for self / above mentioned patient for the ADMINISTRATION OF ANAESTHESIA/SEDATION by the anesthesiologist as deemed appropriate for the proposed procedure. I have been explained in detail about the risks and complication associated with administration of anesthesia like headache, post-operative nausea, drug reaction, irregular heart beat and possible death. I have also been explained all the various options and alternatives.',
      9.2,
      false,
      4.5
    );
    y += 3;
    writeWrapped(
      'I solemnly affirm that all the above have been read over and explained to me in the language I understand.',
      9.2,
      false,
      4.5
    );
    y += 2;
    writeWrapped(
      'I certify that this consent is given by me in my full sense and on my own free will.',
      9.2,
      false,
      4.5
    );
    y += 3;
    writeWrapped(
      'Authorization of patient: I acknowledge that I have an opportunity to discuss the procedure, as stated above with my anesthetists or his/her designees, and I hereby consent to the use of the anesthesia discussed.',
      9.2,
      false,
      4.5
    );
    y += 3;

    if (session.signer.surrogateConsentReason) {
      writeWrapped(
        `Where applicable, please mention the reason for taking surrogate consent: ${session.signer.surrogateConsentReason}`,
        9,
        false,
        4.3
      );
      y += 3;
    }

    ensureSpace(50);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text(`Patient Name: ${session.demographics.name}`, margin, y);
    doc.text(
      `Date and Time: ${session.eSignature ? session.eSignature.signedAtDisplay : '-'}`,
      margin + 95,
      y
    );
    y += 7;

    drawSignatureOnlyBlock(
      doc,
      session,
      margin,
      y,
      session.signer.isSurrogate ? 'Patient attendant sign (Parent / Legal Guardian)' : 'Patient Signature'
    );

    doc.setDrawColor(60);
    doc.rect(margin + 96, y, 86, 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text("Doctor's Note & Signature (Tablet Pen)", margin + 98, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Witness: ${session.formC.witnessName || '-'}`, margin + 98, y + 9);
    doc.text(`Note: ${(session.formC.doctorNote || 'None').slice(0, 44)}`, margin + 98, y + 13);
    tryAddPngSignature(doc, session.formC.doctorSignatureDataUrl, margin + 98, y + 14.5, 38, 7.5);
    doc.text(
      `Date: ${session.formC.doctorDateTime ? formatDateTimeDDMMYYYY(session.formC.doctorDateTime) : '-'}`,
      margin + 98,
      y + 24.5
    );
  }

  addFooter(doc, session, formId, pageWidth, pageHeight);
  return doc;
}

export function downloadFormPdf(session: ConsentSession, formId: FormId): void {
  const doc = buildFormPdf(session, formId);
  const fileName = `${session.demographics.uhid}_Form${formId}_v${session.version}.pdf`;
  doc.save(fileName);
}

export function printFormPdf(session: ConsentSession, formId: FormId): void {
  const doc = buildFormPdf(session, formId);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = 'none';
  iframe.src = String(blobUrl);
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    }
  };
}
