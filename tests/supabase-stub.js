// 테스트용 Supabase 스텁 — family_data 한 키만 메모리에 들고 있는다.
// 번들 안에서 만들어지는 별도 복사본과 테스트가 같은 저장소를 보도록 globalThis에 둔다.
const store = globalThis.__familyRows || (globalThis.__familyRows = new Map());
export const rows = store;

// RLS처럼 이 계정엔 안 보이는 키 / 저장이 막히는 키를 흉내 낸다.
const hidden = globalThis.__familyHiddenKeys || (globalThis.__familyHiddenKeys = new Set());
const blocked = globalThis.__familyBlockedKeys || (globalThis.__familyBlockedKeys = new Set());
export const hiddenKeys = hidden;
export const blockedKeys = blocked;

export function createClient() {
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: { id: "test-user" } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
      signInWithOAuth: async () => ({ error: null })
    },
    from() {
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
