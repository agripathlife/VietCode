# Thiết kế Ngôn ngữ Lập trình Tiếng Việt Phổ Quát (Universal VietCode)

Tài liệu này trình bày kiến trúc **ánh xạ song ánh 2 chiều (Bijective Dual-View)** giúp mở bất kỳ dự án mã nguồn nào từ GitHub (Web/JS/TS/HTML, Python, Rust, C, C++), đọc và chỉnh sửa bằng **tiếng Việt có dấu**, và khi bấm **Chạy** hoặc xuất dự án thì luôn thực thi/xuất ra **đúng mã gốc hợp lệ**.

## 1. Triết lý cốt lõi: Không dịch máy, không biến đổi phá hủy

Một sai lầm phổ biến khi làm ngôn ngữ lập trình tiếng Việt là "dịch thô cả file" hoặc dùng regex thay thế. Với dự án GitHub thật, cách đó sẽ gãy ngay trên chuỗi, comment, tên thư viện, lifetime của Rust (`'a`), hay `#include <stdio.h>` của C.

Giải pháp phổ quát của VietCode tách bạch 3 lớp rõ ràng:

1. **Lớp lưu trữ chuẩn (`Canonical Original Source`)**: Mọi tệp nhập từ GitHub hoặc mẫu đa ngôn ngữ luôn lưu **mã gốc** trong IndexedDB (`file.content`). Nhờ vậy, xuất ZIP hay đối chiếu git diff luôn sạch 100%.
2. **Lớp hồ sơ ngôn ngữ (`src/transpiler/universal/profiles/*.json`)**: Mỗi ngôn ngữ có một tệp JSON định nghĩa bảng từ khóa **song ánh 1-1** (`orig` duy nhất ↔ `vi` duy nhất) gắn với **nhóm ngữ nghĩa chung** (`Cấu trúc`, `Biến`, `Điều kiện`, `Vòng lặp`, `Đối tượng`, `Lỗi`, `Bất đồng bộ`, `Kiểu an toàn`, `Tiền xử lý`).
3. **Bộ phân tích từ vựng bảo toàn vị trí (`universalEngine.ts`)**: Tokenize riêng theo cú pháp từng ngôn ngữ, giữ nguyên tuyệt đối:
   - Mọi khoảng trắng, dấu xuống dòng (bảo toàn số dòng **1-1**).
   - Comment (`//`, `/* */`, `#`).
   - Chuỗi thường, chuỗi ba nháy Python, raw string Rust (`r#"..."#`), raw string C++ (`R"(...)"`), ký tự (`'a'`).
   - Lifetime Rust (`'a`, `'static`).
   - Đường dẫn header trong `#include <...>` / `#include "..."`.
   - Khóa thuộc tính object literal (`{ type: ... }`) và truy cập sau dấu chấm (`obj.in`).

## 2. Bảng lõi ngữ nghĩa chung (Universal Core Vocabulary)

| Khái niệm chung | JS / TS | Python | Rust | C | C++ | Tiếng Việt thống nhất |
| --- | --- | --- | --- | --- | --- | --- |
| Khai báo hàm | `function` | `def` | `fn` | *(theo kiểu trả về)* | *(theo kiểu trả về)* | `hàm` |
| Trả kết quả | `return` | `return` | `return` | `return` | `return` | `trả_về` |
| Hằng số | `const` | *(quy ước)* | `const` | `const` | `const` | `hằng` |
| Rẽ nhánh | `if` / `else` | `if` / `elif` / `else` | `if` / `else` | `if` / `else` | `if` / `else` | `nếu` / `ngược_nếu` / `ngược_lại` |
| Vòng lặp | `for` / `while` | `for` / `while` | `for` / `while` / `loop` | `for` / `while` | `for` / `while` | `cho` / `khi` / `lặp_vô_hạn` |
| Thoát / bỏ qua lượt | `break` / `continue` | `break` / `continue` | `break` / `continue` | `break` / `continue` | `break` / `continue` | `dừng` / `tiếp_tục` |
| Khớp mẫu | `switch` | `match` | `match` | `switch` | `switch` | `chọn_nhánh` / `khớp` |
| Bản ghi / lớp | `class` | `class` | `struct` / `trait` / `impl` | `struct` | `class` / `struct` | `lớp` / `cấu_trúc` / `đặc_tính` / `triển_khai` |
| Quyền truy cập | `public` / `private` | *(quy ước)* | `pub` | — | `public` / `private` | `công_khai` / `riêng_tư` |
| Đúng / sai / rỗng | `true` / `false` / `null` | `True` / `False` / `None` | `true` / `false` / `None` | `NULL` | `true` / `false` / `nullptr` | `đúng` / `sai` / `trống` / `con_trỏ_trống` |
| Xử lý lỗi | `try` / `catch` / `throw` | `try` / `except` / `raise` | `Result` / `Ok` / `Err` | — | `try` / `catch` / `throw` | `thử` / `bắt_lỗi` / `ném_lỗi` / `Kết_Quả` |
| Bất đồng bộ | `async` / `await` | `async` / `await` | `async` / `await` | — | — | `bất_đồng_bộ` / `chờ` |
| Xuất chuẩn | `console.log` | `print` | `println!` | `printf` | `cout` / `endl` | `in_ra` / `in_dòng` / `in_định_dạng` / `in_luồng` |

> Nguyên tắc thiết kế: Một khái niệm giữ đúng **1 từ tiếng Việt thống nhất** xuyên suốt cả 5 họ ngôn ngữ để bạn chỉ cần nhớ 1 bộ từ vựng duy nhất mà đọc hiểu được mọi repo GitHub.

## 3. Chiến lược thực thi trung thực (Run Original)

- **JavaScript / HTML**: Khi bấm **Chạy**, hệ thống luôn lấy mã gốc (`file.content`, đã quy đổi ngược từ bản tiếng Việt nếu bạn vừa sửa) để thực thi trong `<iframe sandbox="allow-scripts">`.
- **Python**: Chuyển về mã Python gốc rồi chạy qua Pyodide (WebAssembly).
- **Rust / C / C++ / TypeScript**: Trình duyệt tĩnh không tự chạy `rustc` / `gcc` / `g++` cục bộ. VietCode hiển thị rõ lệnh biên dịch/chạy gốc tương ứng, kèm nút sao chép mã gốc và xuất ZIP — không giả lập kết quả.

## 4. Lộ trình nâng cấp giai đoạn 2 (tuỳ chọn)

- Gắn **Tree-sitter WASM** để phân tích cây cú pháp AST thật (hiểu ngữ cảnh sâu hơn cả lexer: phân biệt rõ kiểu trả về, tên biến trùng từ khóa, macro phức tạp).
- Bổ sung từ điển cho **Go, Java, C#, Kotlin, Swift, SQL, Bash**.
- Tích hợp **bản dịch tên biến/hàm theo từ điển phụ của từng dự án** (`.vietcode-map.json`) để tách riêng phần từ khóa ngôn ngữ khỏi phần định danh nghiệp vụ.
- Gắn **WebContainer / compiler WASM** nếu sau này muốn chạy trực tiếp TypeScript/Rust/C ngay trong trình duyệt.
