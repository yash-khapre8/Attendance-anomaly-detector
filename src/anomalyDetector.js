/**
 * Attendance anomaly detection using HashMap (Map) and simple linear scans.
 *
 * Anomalies:
 *  - Overall attendance below thresholdPercent (default 75%).
 *  - Three or more consecutive absences.
 */

/**
 * Computes anomalies for a list of attendance records for a single student.
 * @param {Array<{date:string,status:'Present'|'Absent'}>} records - Sorted or unsorted records
 * @param {number} thresholdPercent - e.g., 75 for 75%
 * @returns {{ belowThreshold:boolean, consecutiveAbsencesCount:number, consecutiveAbsenceWindows:Array<{start:string,end:string,count:number}>, attendancePercent:number }}
 */
export function detectAnomaliesForStudent(records, thresholdPercent = 75) {
  if (!Array.isArray(records) || records.length === 0) {
    return {
      belowThreshold: true,
      consecutiveAbsencesCount: 0,
      consecutiveAbsenceWindows: [],
      attendancePercent: 0,
    };
  }

  // Use a Map as a HashMap keyed by ISO date -> status, deduplicating per day if needed
  const dateToStatus = new Map();
  for (const rec of records) {
    if (!rec || !rec.date) continue;
    const normalizedDate = new Date(rec.date).toISOString().slice(0, 10); // YYYY-MM-DD
    // Prefer Present over Absent if duplicates exist for the same date
    if (!dateToStatus.has(normalizedDate) || rec.status === 'Present') {
      dateToStatus.set(normalizedDate, rec.status);
    }
  }

  const uniqueDates = Array.from(dateToStatus.keys()).sort();
  let totalSessions = uniqueDates.length;
  let presentCount = 0;

  // Detect consecutive absences in a single pass over ordered dates
  let currentAbsentRun = 0;
  let maxAbsentRun = 0;
  const windows = [];
  let windowStart = null;

  for (const d of uniqueDates) {
    const status = dateToStatus.get(d);
    if (status === 'Present') {
      presentCount += 1;
      if (currentAbsentRun >= 3 && windowStart) {
        windows.push({ start: windowStart, end: d, count: currentAbsentRun });
      }
      currentAbsentRun = 0;
      windowStart = null;
    } else {
      if (currentAbsentRun === 0) {
        windowStart = d;
      }
      currentAbsentRun += 1;
      if (currentAbsentRun > maxAbsentRun) {
        maxAbsentRun = currentAbsentRun;
      }
    }
  }

  // Check if the last run ends with absences
  if (currentAbsentRun >= 3 && windowStart) {
    windows.push({ start: windowStart, end: uniqueDates[uniqueDates.length - 1], count: currentAbsentRun });
  }

  const attendancePercent = totalSessions === 0 ? 0 : Math.round((presentCount / totalSessions) * 100);
  const belowThreshold = attendancePercent < thresholdPercent;

  return {
    belowThreshold,
    consecutiveAbsencesCount: maxAbsentRun,
    consecutiveAbsenceWindows: windows,
    attendancePercent,
  };
}

/**
 * Groups attendance records by studentId using a HashMap.
 * @param {Array<{studentId:string,name:string,date:string,status:'Present'|'Absent'}>} records
 * @returns {Map<string, Array<{studentId:string,name:string,date:string,status:'Present'|'Absent'}>>}
 */
export function groupRecordsByStudent(records) {
  const map = new Map();
  for (const rec of records) {
    if (!rec || !rec.studentId) continue;
    const list = map.get(rec.studentId) || [];
    list.push(rec);
    map.set(rec.studentId, list);
  }
  return map;
}

/**
 * Runs anomaly detection for all students and returns a summary HashMap.
 * @param {Array<{studentId:string,name:string,date:string,status:'Present'|'Absent'}>} records
 * @param {number} thresholdPercent
 * @returns {Map<string, { studentId:string, name:string, anomalies: ReturnType<typeof detectAnomaliesForStudent> }>} 
 */
export function detectAnomalies(records, thresholdPercent = 75) {
  const grouped = groupRecordsByStudent(records);
  const result = new Map();
  for (const [studentId, list] of grouped.entries()) {
    // Stable sort by date
    list.sort((a, b) => new Date(a.date) - new Date(b.date));
    const anomalies = detectAnomaliesForStudent(
      list.map(r => ({ date: r.date, status: r.status })),
      thresholdPercent
    );
    const name = list[0]?.name || 'Unknown';
    result.set(studentId, { studentId, name, anomalies });
  }
  return result;
}

