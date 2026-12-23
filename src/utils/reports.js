import { format } from 'date-fns';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { saveFile } from './download';
import { sumLoad } from './calculations';
import { formatDistance } from './workoutSchema';

// Loaded only when someone exports, because the PDF and Excel libraries are large.

const HEADERS = ['Date', 'Sport', 'Type', 'Duration', 'Distance', 'Load'];
const toRow = (w) => [w.date, w.sport, w.type || '-', w.duration || '-', formatDistance(w) || '-', w.loadScore ?? 0];
const table = { theme: 'grid', styles: { fontSize: 10, cellPadding: 4 }, headStyles: { fillColor: [37, 99, 235], textColor: 255 } };

const newDocument = (title, subtitle) => {
  const doc = new jsPDF();
  doc.setFont('helvetica', 'bold').setFontSize(20).text(title, 14, 20);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(100).text(subtitle, 14, 27);
  return doc;
};

const period = (today) => `7 days ending ${format(today, 'MMM d, yyyy')}`;

export const downloadWeekPdf = (workouts, today) => {
  const doc = newDocument('Weekly training report', `AthleteOS, ${period(today)}`);
  autoTable(doc, {
    ...table,
    startY: 34,
    head: [HEADERS],
    body: workouts.map(toRow),
    foot: [['Total', `${workouts.length} workouts`, '', '', '', Math.round(sumLoad(workouts))]],
  });
  doc.save(`athleteos-week-${format(today, 'yyyy-MM-dd')}.pdf`);
};

export const downloadWeekSheet = async (workouts, today) => {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Week');
  sheet.addRow([`Weekly training report, ${period(today)}`]).font = { size: 14, bold: true };
  sheet.addRow([]);
  sheet.addRow(HEADERS).font = { bold: true };
  sheet.addRows(workouts.map(toRow));
  HEADERS.forEach((_, i) => { sheet.getColumn(i + 1).width = 16; });
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  saveFile(`athleteos-week-${format(today, 'yyyy-MM-dd')}.xlsx`, await workbook.xlsx.writeBuffer(), type);
};

export const downloadProfilePdf = ({ profile, targets }, today) => {
  const doc = newDocument('Athlete report', `AthleteOS, ${format(today, 'MMM d, yyyy')}`);
  const value = (number, unit) => (number ? `${number} ${unit}`.trim() : '-');
  autoTable(doc, {
    ...table,
    startY: 34,
    head: [['Profile', '']],
    body: [['Name', profile.name || '-'], ['Age', value(profile.age, '')], ['Weight', value(profile.weight, 'kg')], ['Max heart rate', value(profile.maxHR, 'bpm')]],
  });
  autoTable(doc, {
    ...table,
    startY: doc.lastAutoTable.finalY + 6,
    head: [['Targets', '']],
    body: [
      ['Running a week', value(targets.weeklyRunKm, 'km')], ['Cycling a week', value(targets.weeklyCycleKm, 'km')],
      ['Energy a day', value(targets.dailyCalories, 'kcal')], ['Protein a day', value(targets.dailyProtein, 'g')],
    ],
  });
  doc.save(`athleteos-profile-${format(today, 'yyyy-MM-dd')}.pdf`);
};
