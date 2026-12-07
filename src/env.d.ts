declare namespace App {
  interface Locals {
    /** Request id do middleware tính một lần (`requestIdFrom`); dùng cho header, log, lỗi. */
    requestId: string;
  }
}
