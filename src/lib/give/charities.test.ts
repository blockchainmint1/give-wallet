import { describe, it, expect } from "vitest";
import { parseSignedCauses, parseSignedProgramAddress } from "./charities";

// Real list fetched from https://app.nectar-pay.com/api/public/v1/egiving/causes
// on 2026-12-24, signed by NectarPay's current signer.
const real = {
  signed_payload: "{\"issued_at\":\"2026-12-24T16:06:29.697Z\",\"program_address\":\"TnrA8dWd4eYZekRVHXZjmwMznEDsVGdpsg\",\"causes\":[{\"code\":null,\"name\":\"Canyon Church of Christ\",\"city\":null,\"blurb\":null,\"address\":\"Ttc7sFybgHmuzqg3hFQDZJE9HGawnwQ3gj\",\"featured\":false},{\"code\":null,\"name\":\"Monson Church\",\"city\":null,\"blurb\":null,\"address\":\"Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L\",\"featured\":false},{\"code\":null,\"name\":\"SDOHS Track & Field Booster\",\"city\":null,\"blurb\":null,\"address\":\"TpSaAdcdekunSpEFbXkx6NTr4RGvqioYxR\",\"featured\":false}]}",
  signer: "Tetg3kWkTKonYZgfSvSmFhdLQstkYJVHF5",
  signature: "IAskbBbUYfcplgrov1SVgIYcmDdIp9DioZH0n7IdtLtxCqtstZrKXSV9a2aEktlr2z3/nTxBKTySEl+KOlMcYGE=",
};

// The list NectarPay signed on 2026-10-30 with the signer that was retired on
// 2026-12-24. Genuine at the time; it must not be accepted any more.
const retired = {
  signed_payload:
    '{"issued_at":"2026-10-30T09:18:21.997Z","causes":[{"code":null,"name":"CCV Vault","city":null,"blurb":null,"address":"TrWxgEwo2HuhCSEJXfhD2fJnJbUzpTnU9t","featured":false}]}',
  signer: "TmFtZmNYbLmK9uiS3zcXdWUrShB9WqxVdQ",
  signature: "ICGLt8GE9Ijr8PZSpyj673q2iGRHgiJE9Wddhvc3+GkAWAycbGyQIzeXcAsdwBj9dNs2ZVnbi2uYecF7oo7JNcQ=",
};

describe("NectarPay signed cause list", () => {
  it("accepts a genuine list", () => {
    const causes = parseSignedCauses(real);
    expect(causes?.map((c) => c.address)).toEqual([
      "Ttc7sFybgHmuzqg3hFQDZJE9HGawnwQ3gj",
      "Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L",
      "TpSaAdcdekunSpEFbXkx6NTr4RGvqioYxR",
    ]);
    expect(causes?.[0].name).toBe("Canyon Church of Christ");
  });
  it("reads the program wallet only from the verified payload", () => {
    expect(parseSignedProgramAddress(real)).toBe("TnrA8dWd4eYZekRVHXZjmwMznEDsVGdpsg");
  });
  it("refuses a list with a swapped cause address", () => {
    expect(parseSignedCauses({ ...real, signed_payload: real.signed_payload.replace("Ttc7", "Ttc8") })).toBeNull();
    expect(parseSignedProgramAddress({ ...real, signed_payload: real.signed_payload.replace("TnrA", "TnrB") })).toBeNull();
  });
  it("refuses a different signer", () => {
    expect(parseSignedCauses({ ...real, signer: "Tst3dVnJbFrnx5ChmK6qj9F3M8YNsHWR44" })).toBeNull();
  });
  it("refuses the retired signer, even with its genuine old signature", () => {
    expect(parseSignedCauses(retired)).toBeNull();
    expect(parseSignedProgramAddress(retired)).toBeNull();
  });
});
