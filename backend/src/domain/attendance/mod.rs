pub mod model;
pub mod parser;

pub use model::{AttendanceRecord, AttendanceSession, AttendanceState, ParsedAttendance};
pub use parser::{
    iso_date, looks_like_attendance_sheet, parse_attendance, parse_attendance_sheet,
    parse_date_header,
};
