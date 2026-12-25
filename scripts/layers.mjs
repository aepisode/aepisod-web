import path from "node:path";

const root = path.resolve("src");
const relative = (file) =>
  path
    .relative(root, file)
    .replaceAll(path.sep, "/")
    .replace(/\.[cm]?[jt]sx?$/, "");

function layer(file) {
  const [dir, feature, role] = file.split("/");
  if (dir === "features") return role;
  if (
    file === "server/types" ||
    file === "products/types" ||
    file === "products/storybook/product" ||
    file === "products/source" ||
    file === "products/story" ||
    file === "products/browser"
  )
    return "shared";
  if (file === "server/db") return "db";
  if (dir === "server") return feature;
  if (dir === "integrations" || dir === "products") return dir;
  return "screen";
}

// Local dependencies only. Client entries have a smaller allowlist than server screens.
const allowed = {
  client: ["screen", "actions"],
  screen: [
    "editorial",
    "screen",
    "release",
    "actions",
    "service",
    "errors",
    "products",
  ],
  actions: ["action", "errors", "service"],
  service: [
    "editorial",
    "service",
    "repository",
    "db",
    "errors",
    "integrations",
    "products",
  ],
  repository: ["db", "integrations"],
  integrations: ["errors", "integrations", "products"],
  products: ["products"],
  db: ["errors"],
  action: ["errors", "release"],
  release: ["editorial", "integrations"],
  editorial: [],
  errors: [],
  shared: [],
  catalog: ["products"],
};

// Only named reads belong in server-rendered screens.
const reads = {
  storybook: [
    "storyContext",
    "privacyContact",
    "returned",
    "seasonRoute",
    "storyHome",
    "adminQueue",
    "downloadPhoto",
  ],
  health: ["databaseReady"],
  access: ["owner", "preview"],

  orders: ["available", "saleInfo", "returnToOrder"],
  results: ["result"],
  sharing: ["shared"],
};

export const layers = {
  create(context) {
    const file = relative(context.filename);
    const body = context.sourceCode.ast.body;
    const role = layer(file);
    const from = ["products/story", "products/browser"].includes(file)
      ? "catalog"
      : body[0]?.directive === "use client"
        ? "client"
        : role;
    const sqlAllowed = ["repository", "db"].includes(role);
    const fail = (node, message) => context.report({ node, message });

    function check(node) {
      const source = node.source;
      const name =
        source?.type === "TemplateLiteral" && !source.expressions.length
          ? source.quasis[0].value.cooked
          : source?.value;
      if (typeof name !== "string") return;
      if (
        /^(@electric-sql\/pglite|@supabase\/|pg$|postgres$)/.test(name) &&
        role !== "db"
      )
        fail(node, "DB 드라이버는 server/db.ts에서만 불러오세요.");
      if (!name.startsWith("@/") && !name.startsWith(".")) return;
      const target = relative(
        name.startsWith("@/")
          ? path.resolve(root, name.slice(2))
          : path.resolve(path.dirname(context.filename), name),
      );
      const to = layer(target);
      if (
        to === "shared" ||
        (from === "db" &&
          ["integrations/pricing", "integrations/photos"].includes(target))
      )
        return;
      if (!allowed[from]?.includes(to)) {
        fail(node, from + " → " + to + " 호출은 허용하지 않습니다.");
        return;
      }
      if (from === "screen" && to === "service") {
        const feature = target.split("/")[1];
        const names =
          file === "app/api/storybook/orders/[[...parts]]/route" &&
          feature === "storybook"
            ? ["workerRequest"]
            : file === "app/api/webhooks/groble/route" && feature === "results"
              ? ["runPending"]
              : file === "app/api/webhooks/groble/route" && feature === "orders"
                ? ["receiveGroble"]
                : reads[feature];
        if (
          node.type !== "ImportDeclaration" ||
          !node.specifiers.every((spec) => names?.includes(spec.imported?.name))
        )
          fail(
            node,
            "화면에서는 조회 함수만 직접 부르고 변경은 서버 액션을 거치세요.",
          );
      }
      if (
        to === "repository" &&
        (path.dirname(file) !== path.dirname(target) ||
          node.type !== "ImportDeclaration")
      )
        fail(node, "같은 기능의 로직만 DB 파일을 직접 가져올 수 있습니다.");
      if (
        from === "service" &&
        to === "db" &&
        !(
          node.type === "ImportDeclaration" &&
          node.specifiers.every((spec) =>
            ["transaction", "Session"].includes(spec.imported?.name),
          )
        )
      )
        fail(node, "로직은 트랜잭션과 Session 타입만 가져올 수 있습니다.");
      if (
        from === "repository" &&
        to === "integrations" &&
        node.importKind !== "type"
      )
        fail(node, "DB에서 외부 서비스를 호출할 수 없습니다.");
    }

    function checkSQL(node, text) {
      if (
        !sqlAllowed &&
        typeof text === "string" &&
        /^\s*(select\s+(?:.+\s+from\b|[0-9*]|\w+\s*\()|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|create\s+(table|role|function)\b)/is.test(
          text,
        )
      )
        fail(node, "SQL은 repository.ts와 server/db.ts에만 작성하세요.");
    }

    return {
      BlockStatement(node) {
        if (node.body[0]?.expression?.value === "use server")
          fail(node, "인라인 서버 액션은 features/*/actions.ts로 옮기세요.");
      },
      Program(node) {
        if (body[0]?.directive === "use server" && role !== "actions")
          fail(node, "서버 액션은 features/*/actions.ts에 두세요.");
        if (role === "actions" && body[0]?.directive !== "use server")
          fail(node, '서버 액션 파일은 "use server"로 시작하세요.');
        if (
          ["service", "repository", "integrations", "db"].includes(role) &&
          !body.some(
            (n) =>
              n.type === "ImportDeclaration" &&
              n.source.value === "server-only",
          )
        )
          fail(node, '서버 파일에 import "server-only"가 필요합니다.');
      },
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      CallExpression(node) {
        if (node.callee.name === "require")
          check({ ...node, source: node.arguments[0] });
        if (
          !sqlAllowed &&
          (node.callee.property?.name === "query" ||
            node.callee.property?.value === "query")
        )
          fail(node, "DB 질의는 repository.ts에 작성하세요.");
      },
      Literal(node) {
        checkSQL(node, node.value);
      },
      TemplateElement(node) {
        checkSQL(node, node.value.cooked);
      },
    };
  },
};
