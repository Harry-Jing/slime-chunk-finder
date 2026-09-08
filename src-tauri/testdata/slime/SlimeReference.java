// Reference generator for src-tauri/testdata/slime/java-reference-v1.json.
//
// It evaluates the Minecraft Java Edition slime chunk rule with the real
// java.util.Random and Java int/long arithmetic so the Rust port can be checked
// against authentic overflow and LCG behavior. The expression matches
// WorldgenRandom.seedSlimeChunk (1.21) and the historic Minecraft wiki listing.
//
// Regenerate with: java SlimeReference.java > java-reference-v1.json
import java.util.Random;

public class SlimeReference {
    static boolean isSlimeChunk(long seed, int x, int z) {
        Random rnd = new Random(seed
                + (long) (x * x * 0x4c1906)
                + (long) (x * 0x5ac0db)
                + (long) (z * z) * 0x4307a7L
                + (long) (z * 0x5f24f) ^ 0x3ad8025fL);
        return rnd.nextInt(10) == 0;
    }

    static String jsonString(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }

    public static void main(String[] args) {
        long[] gridSeeds = {0L, 1L, -1L, 42L, 123456789L, -8823893289L, Long.MAX_VALUE, Long.MIN_VALUE, 3257840388504953787L};
        int half = 16;
        StringBuilder out = new StringBuilder();
        out.append("{\n");
        out.append("  \"generator\": \"SlimeReference.java\",\n");
        out.append("  \"rule\": \"new Random(seed + (long)(x*x*0x4c1906) + (long)(x*0x5ac0db) + (long)(z*z)*0x4307a7L + (long)(z*0x5f24f) ^ 0x3ad8025fL).nextInt(10) == 0\",\n");

        // Dense grids: rows are indexed by z (min_z first), characters by x (min_x first).
        out.append("  \"grids\": [\n");
        for (int s = 0; s < gridSeeds.length; s++) {
            long seed = gridSeeds[s];
            out.append("    {\"seed\": ").append(seed).append(", \"min_x\": ").append(-half)
               .append(", \"max_x\": ").append(half).append(", \"min_z\": ").append(-half)
               .append(", \"max_z\": ").append(half).append(", \"rows\": [\n");
            for (int z = -half; z <= half; z++) {
                StringBuilder row = new StringBuilder();
                for (int x = -half; x <= half; x++) row.append(isSlimeChunk(seed, x, z) ? 'S' : '.');
                out.append("      \"").append(row).append("\"").append(z < half ? ",\n" : "\n");
            }
            out.append("    ]}").append(s < gridSeeds.length - 1 ? ",\n" : "\n");
        }
        out.append("  ],\n");

        // Sparse cases at large coordinates where int overflow matters.
        int[] coords = {0, 1, -1, 7, -13, 100, -100, 1000, -1000, 12345, -12345, 100000, -100000, 1875000, -1875000, 46875, 2147483647, -2147483648, 65536, -65536, 1234567, -7654321};
        long[] seeds = {0L, 42L, -8823893289L, Long.MAX_VALUE, Long.MIN_VALUE, 1234567890123456789L};
        out.append("  \"cases\": [\n");
        boolean first = true;
        for (long seed : seeds) {
            for (int x : coords) {
                for (int z : coords) {
                    if (!first) out.append(",\n");
                    first = false;
                    out.append("    {\"seed\": ").append(seed).append(", \"x\": ").append(x)
                       .append(", \"z\": ").append(z).append(", \"slime\": ").append(isSlimeChunk(seed, x, z)).append("}");
                }
            }
        }
        out.append("\n  ],\n");

        // java.util.Random.nextInt(10) sequences for the LCG port.
        long[] rngSeeds = {0L, 1L, -1L, 42L, 987234911L, Long.MAX_VALUE, Long.MIN_VALUE, -6149067968769052617L};
        out.append("  \"next_int_10\": [\n");
        for (int i = 0; i < rngSeeds.length; i++) {
            Random r = new Random(rngSeeds[i]);
            out.append("    {\"seed\": ").append(rngSeeds[i]).append(", \"values\": [");
            for (int k = 0; k < 24; k++) out.append(k > 0 ? ", " : "").append(r.nextInt(10));
            out.append("]}").append(i < rngSeeds.length - 1 ? ",\n" : "\n");
        }
        out.append("  ],\n");

        // Full 31-bit next() outputs so rejection sampling can be verified exactly.
        out.append("  \"next_int_bounds\": [\n");
        int[] bounds = {1, 2, 3, 7, 10, 16, 100, 1000, 2147483647};
        for (int i = 0; i < bounds.length; i++) {
            Random r = new Random(20260907L + i);
            out.append("    {\"seed\": ").append(20260907L + i).append(", \"bound\": ").append(bounds[i]).append(", \"values\": [");
            for (int k = 0; k < 12; k++) out.append(k > 0 ? ", " : "").append(r.nextInt(bounds[i]));
            out.append("]}").append(i < bounds.length - 1 ? ",\n" : "\n");
        }
        out.append("  ],\n");

        // String.hashCode for text seeds, including non-BMP and CJK text.
        String[] texts = {"", "0", "hello", "Hello", "slime", "史莱姆", "🟢 slime", "a".repeat(40), "-", "9223372036854775808", " 42 ", "12abc"};
        out.append("  \"string_hash_code\": [\n");
        for (int i = 0; i < texts.length; i++) {
            out.append("    {\"text\": ").append(jsonString(texts[i])).append(", \"hash\": ").append(texts[i].hashCode()).append("}")
               .append(i < texts.length - 1 ? ",\n" : "\n");
        }
        out.append("  ]\n");
        out.append("}\n");
        System.out.print(out);
    }
}
