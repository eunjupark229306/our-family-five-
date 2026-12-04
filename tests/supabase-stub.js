// 테스트용 Supabase 스텁 — family_data 키와 가계부 표를 메모리에 들고 있는다.
// 번들 안에서 만들어지는 별도 복사본과 테스트가 같은 저장소를 보도록 globalThis에 둔다.
const store = globalThis.__familyRows || (globalThis.__familyRows = new Map());
export const rows = store;

// RLS처럼 이 계정엔 안 보이는 키 / 저장이 막히는 키를 흉내 낸다.
const hidden = globalThis.__familyHiddenKeys || (globalThis.__familyHiddenKeys = new Set());
const blocked = globalThis.__familyBlockedKeys || (globalThis.__familyBlockedKeys = new Set());
export const hiddenKeys = hidden;
export const blockedKeys = blocked;

// 가계부 표(설정·내역)는 배열로 들고 있는다.
const budgetTables = globalThis.__budgetTables || (globalThis.__budgetTables = {
  budget_settings: [],
  budget_transactions: []
});
export const budget = budgetTables;

let sequence = 0;
const nextId = () => `bt-${++sequence}`;

function budgetRows(table) {
  if (!budgetTables[table]) budgetTables[table] = [];
  return budgetTables[table];
}

function matches(row, filters) {
  return filters.every(([column, kind, value]) => {
    const current = row[column];
    if (kind === "eq") return current === value;
    if (kind === "gte") return current >= value;
    if (kind === "lt") return current < value;
    if (kind === "lte") return current <= value;
    if (kind === "in") return Array.isArray(value) && value.includes(current);
    return true;
  });
}

function budgetQuery(table, op, payload) {
  const state = { filters: [], order: null };

  const execute = () => {
    const all = budgetRows(table);
    const hit = all.filter(row => matches(row, state.filters));

    if (op === "select") {
      let data = hit.map(row => JSON.parse(JSON.stringify(row)));
      if (state.order) {
        const [column, options] = state.order;
        const direction = options && options.ascending === false ? -1 : 1;
        data.sort((a, b) => {
          if (a[column] === b[column]) return 0;
          return a[column] > b[column] ? direction : -direction;
        });
      }
      return { data, error: null };
    }

    if (op === "insert") {
      budgetRows(table).push(JSON.parse(JSON.stringify(payload)));
      return { data: null, error: null };
    }

    if (op === "upsert") {
      const keys = Object.keys(payload);
      const existing = all.find(row => row.family_id !== undefined && row.family_id === payload.family_id);
      if (existing) Object.assign(existing, JSON.parse(JSON.stringify(payload)));
      else budgetRows(table).push(JSON.parse(JSON.stringify(payload)));
      return { data: null, error: null, keys };
    }

    if (op === "update") {
      hit.forEach(row => Object.assign(row, JSON.parse(JSON.stringify(payload))));
      return { data: null, error: null };
    }

    if (op === "delete") {
      for (const row of hit) {
        const index = budgetRows(table).indexOf(row);
        if (index >= 0) budgetRows(table).splice(index, 1);
      }
      return { data: null, error: null };
    }

    return { data: null, error: null };
  };

  const chain = {
    eq(column, value) { state.filters.push([column, "eq", value]); return chain; },
    gte(column, value) { state.filters.push([column, "gte", value]); return chain; },
    lt(column, value) { state.filters.push([column, "lt", value]); return chain; },
    lte(column, value) { state.filters.push([column, "lte", value]); return chain; },
    in(column, values) { state.filters.push([column, "in", values]); return chain; },
    order(column, options) { state.order = [column, options]; return chain; },
    limit() { return chain; },
    maybeSingle: async () => {
      const result = execute();
      return { data: result.data && result.data[0] ? result.data[0] : null, error: null };
    },
    single: async () => {
      const result = execute();
      return { data: result.data && result.data[0] ? result.data[0] : null, error: null };
    },
    then(resolve, reject) {
      try {
        resolve(execute());
      } catch (error) {
        if (reject) reject(error);
      }
    }
  };

  return chain;
}

export function createClient() {
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: { id: "test-user" } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
      signInWithOAuth: async () => ({ error: null })
    },
    from(table) {
      if (table === "budget_settings" || table === "budget_transactions") {
        return {
          select() {
            return budgetQuery(table, "select");
          },
          insert(record) {
            const rowsToSave = Array.isArray(record) ? record : [record];
            rowsToSave.forEach(item => {
              budgetRows(table).push(Object.assign({ id: nextId() }, JSON.parse(JSON.stringify(item))));
            });
            return Promise.resolve({ data: null, error: null });
          },
          upsert(record) {
            return Promise.resolve(budgetQuery(table, "upsert", record));
          },
          update(patch) {
            return budgetQuery(table, "update", patch);
          },
          delete() {
            return budgetQuery(table, "delete");
          }
        };
      }

      return {
        select() {
          const filters = {};
          const chain = {
            eq(column, value) {
              filters[column] = value;
              return chain;
            },
            maybeSingle: async () => {
              const key = filters.key;
              if (key === undefined) return { data: null, error: null };
              if (hidden.has(key)) return { data: null, error: null };
              return {
                data: rows.has(key) ? { value: JSON.parse(JSON.stringify(rows.get(key))) } : null,
                error: null
              };
            },
            order: async () => ({ data: [], error: null }),
            limit: async () => ({ data: [], error: null }),
            gte: () => chain,
            lte: () => chain,
            in: () => chain,
            single: async () => ({ data: null, error: null })
          };
          return chain;
        },
        async upsert(record) {
          if (record && record.key && blocked.has(record.key)) {
            return {
              error: {
                code: "23505",
                message: 'duplicate key value violates unique constraint "family_data_pkey"'
              }
            };
          }
          if (record && record.key) {
            rows.set(record.key, JSON.parse(JSON.stringify(record.value)));
          }
          return { error: null };
        },
        async insert() {
          return { data: null, error: null };
        },
        async delete() {
          return { error: null };
        }
      };
    }
  };
}
