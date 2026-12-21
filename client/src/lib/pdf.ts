import { jsPDF } from 'jspdf';
import { formatInrNumber, getBillingCycleLabel } from './format.ts';
import { formatIstDateTime12h } from './timeFormat.ts';
import type { Gym, Subscription } from '../types/index.ts';

interface ReceiptPdfParams {
  subscription: Subscription;
  memberName: string;
  memberEmail?: string;
  gym?: Gym | null;
}

/** Draw a crisp vector Rupee (₹) glyph because jsPDF's built-in Helvetica lacks U+20B9. */
function drawVectorRupee(doc: jsPDF, x: number, baselineY: number): void {
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.45);
  // Top horizontal bar
  doc.line(x, baselineY - 3.6, x + 2.5, baselineY - 3.6);
  // Second horizontal bar
  doc.line(x, baselineY - 2.35, x + 2.5, baselineY - 2.35);
  // Upper curve / right shoulder
  doc.line(x + 1.05, baselineY - 3.6, x + 1.85, baselineY - 2.95);
  doc.line(x + 1.85, baselineY - 2.95, x + 1.25, baselineY - 2.0);
  doc.line(x + 1.25, baselineY - 2.0, x + 0.15, baselineY - 1.55);
  // Diagonal leg
  doc.line(x + 0.15, baselineY - 1.55, x + 2.25, baselineY);
}

/** Generate and download a formatted GymSpottr membership payment receipt PDF. */
export function downloadReceiptPdf({
  subscription,
  memberName,
  memberEmail,
  gym,
}: ReceiptPdfParams): void {
  const doc = new jsPDF();
  const gymName = gym?.name ?? subscription.gym?.name ?? 'GymSpottr Partner Club';
  const gymAddress = gym?.address ?? subscription.gym?.address ?? '';
  const formattedAmount = formatInrNumber(subscription.amountPaid);

  // Pitch-black athletic header banner with racing-red accent stripe
  doc.setFillColor(7, 7, 9);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 34, 210, 2.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.text('GYMSPOTTR', 18, 17);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(239, 68, 68);
  doc.text('OFFICIAL MEMBERSHIP RECEIPT (INR)', 18, 25);

  doc.setTextColor(228, 228, 231);
  doc.setFontSize(10);
  doc.text(subscription.receiptNumber, 192, 21, { align: 'right' });

  // Body details
  let y = 52;

  const addRow = (label: string, value: string): void => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(113, 113, 122);
    doc.text(label.toUpperCase(), 18, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(value, 76, y);

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.2);
    doc.line(18, y + 3.5, 192, y + 3.5);
    y += 12.5;
  };

  addRow('Gym Facility', gymName);
  if (gymAddress) addRow('Facility Address', gymAddress);
  addRow('Member Name', memberName);
  if (memberEmail) addRow('Member Email', memberEmail);
  addRow('Receipt Number', subscription.receiptNumber);
  addRow('Membership Plan', subscription.plan?.name ?? 'Standard Plan');
  addRow(
    'Billing Cycle',
    getBillingCycleLabel(subscription.plan?.billingCycle, subscription.plan?.durationDays),
  );
  addRow('Payment Method', subscription.paymentMethod ?? 'UPI');
  addRow('Status', subscription.status);
  addRow('Start Date', new Date(subscription.startDate).toLocaleDateString('en-IN'));
  addRow('End Date', new Date(subscription.endDate).toLocaleDateString('en-IN'));
  addRow(
    'Freeze Allowance',
    `${subscription.freezeDaysUsed} / ${subscription.plan?.maxFreezeDays ?? 5} days used`,
  );

  // Highlighted INR Total Box
  y += 5;
  doc.setFillColor(244, 244, 245);
  doc.roundedRect(18, y, 174, 24, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(63, 63, 70);
  doc.text('TOTAL AMOUNT PAID', 26, y + 14.5);

  // Print "INR " + vector ₹ + amount aligned cleanly on the right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(5, 150, 105);
  const amountWidth = doc.getTextWidth(formattedAmount);
  const inrLabel = 'INR ';
  const inrWidth = doc.getTextWidth(inrLabel);
  const rightEdge = 184;
  const amountStartX = rightEdge - amountWidth;
  const rupeeStartX = amountStartX - 3.6;
  const inrStartX = rupeeStartX - inrWidth;
  const baselineY = y + 15;

  doc.text(inrLabel, inrStartX, baselineY);
  drawVectorRupee(doc, rupeeStartX, baselineY);
  doc.text(formattedAmount, amountStartX, baselineY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text(
    `Generated on ${formatIstDateTime12h(new Date(), { includeYear: true })} IST via GymSpottr · No Excuses. Train Smarter.`,
    105,
    280,
    { align: 'center' },
  );

  doc.save(`${subscription.receiptNumber}.pdf`);
}
