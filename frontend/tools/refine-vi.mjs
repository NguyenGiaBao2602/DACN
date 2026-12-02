import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
function edit(file, replacements) {
  let text = fs.readFileSync(path.join(root, "src", file), "utf8");
  for (const [before, after] of replacements) {
    if (!text.includes(before))
      throw Error("Missing expected text in " + file + ": " + before);
    text = text.replaceAll(before, after);
  }
  fs.writeFileSync(path.join(root, "src", file), text);
}
edit("components/UI.tsx", [
  [
    "import { useEffect,",
    'import {number} from "../lib/presentation";\nimport { useEffect,',
  ],
  ["String(Math.round(n))", "number(Math.round(n))"],
  ["(n / 1048576).toFixed(2)", "number(n / 1048576,2)"],
  ["(n / 1024).toFixed(1)", "number(n / 1024,1)"],
  ["`${n} B`", "`${number(n)} B`"],
]);
edit("pages/Overview.tsx", [
  [
    "import { Link }",
    'import {actionLabel,typeLabel} from "../lib/presentation";\nimport { Link }',
  ],
  [
    '`Welcome back, ${user?.full_name.split(" ")[0]}.`',
    '`Chào mừng trở lại, ${user?.full_name.split(" ")[0]}.`',
  ],
  ['"en-US"', '"vi-VN"'],
  ['month: "short",', 'timeZone:"Asia/Ho_Chi_Minh",\nmonth: "short",'],
  [
    "new Date(v).toLocaleDateString",
    'new Date(v+"T00:00:00+07:00").toLocaleDateString',
  ],
  ['dataKey="uploads"', 'dataKey="uploads" name="Tệp đã tải lên"'],
  [
    '{t.name === "octet-stream"\n                        ? "Nhị phân"\n                        : t.name.toUpperCase()}',
    "{typeLabel(t.name)}",
  ],
  ['{l.action.replaceAll(".", " · ")}', "{actionLabel(l.action)}"],
]);
edit("layouts/AppLayout.tsx", [
  [
    "import { useState }",
    'import {actionLabel} from "../lib/presentation";\nimport { useState }',
  ],
  [">THỬ NGHIỆM</span>", ">4 KB</span>"],
  ["{l.action}", "{actionLabel(l.action)}"],
]);
edit("pages/Files.tsx", [
  [
    "import { useEffect,",
    'import {actionLabel,resultLabel,number} from "../lib/presentation";\nimport { useEffect,',
  ],
  ["} of {files.length} files", "} trong {files.length} tệp"],
  ["decrypted.time.toFixed(1)", "number(decrypted.time,1)"],
  ["{l.action}", "{actionLabel(l.action)}"],
  ["{l.result}", "{resultLabel(l.result)}"],
]);
edit("pages/Audit.tsx", [
  [
    "import { useState }",
    'import {actionLabel,sourceLabel} from "../lib/presentation";\nimport { useState }',
  ],
  [
    'l.action + " " + l.user',
    'l.action + " " + actionLabel(l.action) + " " + l.user',
  ],
  [
    "<option key={a}>{a}</option>",
    "<option key={a} value={a}>{actionLabel(a)}</option>",
  ],
  [
    "<code>{l.action}</code>",
    "<span title={l.action}>{actionLabel(l.action)}</span>",
  ],
  ["{String(l.details.source)}", "{sourceLabel(l.details.source)}"],
]);
edit("pages/Lab.tsx", [
  [
    "import { useState }",
    'import {resultLabel,sourceLabel,expectedLabel} from "../lib/presentation";\nimport { useState }',
  ],
  ["${result.run.status}", "${resultLabel(result.run.status)}"],
  ["{run.status}", "{resultLabel(run.status)}"],
  ["{r.status}", "{resultLabel(r.status)}"],
  ["{String(run.evidence.source)}", "{sourceLabel(run.evidence.source)}"],
  ["{r.expected_result}", "{expectedLabel(r.scenario_code,r.expected_result)}"],
]);
edit("pages/Analytics.tsx", [
  [
    "import { useRef,",
    'import {number,runtimeLabel} from "../lib/presentation";\nimport { useRef,',
  ],
  [
    "`${done} of 45 complete — measurements are recorded only after the batch completes`",
    "`Đã hoàn tất ${done}/45 lượt đo. Chỉ lưu kết quả khi toàn bộ đợt đo hoàn thành.`",
  ],
  [
    "<option key={e}>{e}</option>",
    "<option key={e} value={e}>{runtimeLabel(e)}</option>",
  ],
  [
    'environment + " · selected workload across sizes"',
    'runtimeLabel(environment) + " · tổng hợp các kích thước của loại dữ liệu đã chọn"',
  ],
  [
    "median(rows.map((r) => r.encryption_time_ms)).toFixed(2)",
    "number(median(rows.map((r) => r.encryption_time_ms)),2)",
  ],
  [
    "median(rows.map((r) => r.throughput_mbps)).toFixed(1)",
    "number(median(rows.map((r) => r.throughput_mbps)),1)",
  ],
  ["c.min.toFixed(2)", "number(c.min,2)"],
  ["c.encryption.toFixed(2)", "number(c.encryption,2)"],
  ["c.max.toFixed(2)", "number(c.max,2)"],
  ["mean.toFixed(2)", "number(mean,2)"],
  ["sd.toFixed(2)", "number(sd,2)"],
  ["v.toFixed(2)", "number(v,2)"],
  ['dataKey="throughput"', 'dataKey="throughput" name="Thông lượng (MiB/s)"'],
]);
edit("pages/Settings.tsx", [
  [
    "import { useState }",
    'import {roleLabel} from "../lib/presentation";\nimport { useState }',
  ],
  ["{user?.role.toUpperCase()}", "{roleLabel(user?.role)}"],
]);
edit("pages/Upload.tsx", [
  [
    "import { useRef,",
    'import {number} from "../lib/presentation";\nimport { useRef,',
  ],
  [
    "`Uploaded ${uploadPercent}% of request body`",
    "`Đã truyền ${uploadPercent}% dữ liệu yêu cầu`",
  ],
  [
    "result.package.encryption_time_ms!.toFixed(1)",
    "number(result.package.encryption_time_ms!,1)",
  ],
  ["result.uploadMs.toFixed(1)", "number(result.uploadMs,1)"],
]);
console.log(
  "Refined dynamic labels, event names, results and Vietnamese number/date formats.",
);
