pub mod model;
pub mod parser;

pub use model::{
    AttendanceRecord, AttendanceSession, AttendanceState, ParsedAttendance, iso_date,
    parse_date_header,
};
pub use parser::{looks_like_attendance_sheet, parse_attendance, parse_attendance_sheet};
