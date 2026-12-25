// Tránh mở cửa sổ console thừa khi chạy bản release trên Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    vietcode_desktop_lib::run();
}
