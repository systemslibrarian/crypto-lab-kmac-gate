# KMAC Gate

**Keyed Keccak · SP 800-185 / FIPS 202**

SHAKE, cSHAKE, and KMAC built on one Keccak-f[1600] sponge — the same permutation doing hash,
XOF, domain-separated XOF, and keyed MAC.

**Live demo:** https://systemslibrarian.github.io/crypto-lab-kmac-gate/

---

## What It Is

An interactive, browser-only demonstration that four cryptographic functions people usually meet
separately are one machine with four labels.

The primitives are real and hand-rolled, not called out to a library:

| Function | Spec | Rate / capacity | Domain suffix |
| --- | --- | --- | --- |
| **Keccak-f[1600]** | FIPS 202 §3.2 | — | — |
| **SHA3-256** | FIPS 202 | 136 / 64 bytes | `0x06` |
| **SHAKE128 / SHAKE256** | FIPS 202 | 168 / 32, 136 / 64 bytes | `0x1F` |
| **cSHAKE128 / cSHAKE256** | SP 800-185 §3 | as SHAKE | `0x04` with nonempty N or S, otherwise SHAKE’s `0x1F` |
| **KMAC128 / KMAC256 / KMACXOF** | SP 800-185 §4 | as cSHAKE | `0x04` |

Plus the SP 800-185 encoding functions the last two are framed with: `left_encode`,
`right_encode`, `encode_string` and `bytepad`.

**Standards update — October 8, 2026.** NIST published the
[SP 800-185 Revision 1 initial public draft](https://csrc.nist.gov/pubs/sp/800/185/r1/ipd),
with comments due December 7, 2026. It proposes streaming XOF interfaces using
`INIT`, `ABSORB` and `SQUEEZE`, while preserving the existing single-call outputs.
This is a draft, not a replacement final standard. The lab continues to follow the
final SP 800-185 specification; its incremental sponge operations demonstrate the
mechanism, but do not establish conformance to the draft's streaming API.

**The "one sponge" claim is literally true in the code, and enforced by tests.** There is exactly
one `keccakF1600` function and exactly one `Sponge` class in `src/`; every mode reaches the
permutation through them. `src/keccak/architecture.test.ts` checks this two ways — behaviourally
(every mode moves the same shared call counter) and structurally (the source defines the round
function, the permutation and the sponge exactly once, and no mode module calls the permutation
directly).

**Security model.** The key is whatever you type; it lives in a text box and in memory for the
session, and is never persisted or transmitted. There is no backend and no network call. The
only thing written to storage is the pinned theme name, which the page overwrites on every load
rather than reading.

**This is not production cryptography.** It is a teaching implementation whose priority is that
you can read it. The permutation uses BigInt arithmetic in a JIT-compiled runtime and tag
comparison is branch-free in shape only; neither offers any timing guarantee. Use a vetted
library for anything real.

## Exhibits

1. **The core — one permutation, counted.** A live count of Keccak-f[1600] invocations for the
   current render, broken down per stage, with the parts shown summing to the whole. Beside it, a
   table of the four modes' rate/capacity splits and domain-separation suffix bytes — the same
   message, four framings.
2. **Stage 1 — SHA3-256.** Type a message; watch it padded into 136-byte blocks, each XORed into
   the rate and permuted. The rate/capacity split is drawn to scale, and a stepper walks the
   blocks one at a time, showing the 5×5 lane grid after each permutation with changed lanes
   underlined. The padded block is shown with the domain suffix and the pad10*1 final bit marked
   as bytes you can point at.
3. **Stage 2 — SHAKE128/256.** A draggable output-length control from 16 to 512 bytes. The page
   squeezes the same message separately at a short length and compares byte-for-byte against the
   prefix of the long output, so "longer output is a continuation, not a rehash" is shown rather
   than asserted. A second check splits one squeeze in two and confirms the concatenation matches.
4. **Stage 3 — cSHAKE128/256.** Editable function name `N` and customization string `S`. Changing
   `S` by one character is shown producing an unrelated output. Separately and always, the page
   computes cSHAKE with empty `N` and `S` against plain SHAKE and shows the byte-level equality
   that proves the spec's fallback. The framed prefix cSHAKE absorbs is displayed as hex.
5. **Stage 4 — KMAC128/256 + KMACXOF (break it yourself).** Type a key and a message, compute the tag,
   verify it — then tamper and verify again, and watch the real verifier reject. Also computes
   output-length binding live: KMAC at 256 and 512 bits produces unrelated tags, while KMACXOF at
   the two lengths produces one as a prefix of the other.
6. **Why key it this way.** A compact closing panel placing KMAC beside a naive
   `SHA-256(key ‖ message)` MAC — both really computed — with the structural numbers that explain
   the difference.
7. **Scope.** What is real, what is not, and what is deliberately absent.

## When to Use It

- **KMAC** authenticates a message with a secret key and a customization string. Its requested tag length is part of the computation.
- **KMACXOF** illustrates an extendable stream. For derived keys, KDF-KMAC passes the context as the message, the output length in bits, and the purpose label as the customization string. [NIST SP 800-108 Rev. 1, Figure 4](https://doi.org/10.6028/NIST.SP.800-108r1-upd1)
- **Use cSHAKE** when two subsystems share a hash function and you need their outputs to be
  independent — the customization string makes each its own function.
- **Do NOT use `SHA-256(key ‖ message)` as a MAC.** Merkle–Damgård emits its chaining state as the
  digest, so a tag holder can append to the message and forge a valid tag for the longer message
  without the key. Use HMAC, or KMAC.
- **Do NOT use this code.** It is a teaching implementation, not a hardened one.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-kmac-gate/

Type a message and watch one digest, one extendable output, and one domain-separated output come
from separate runs of the same permutation. Compute a KMAC tag, verify it, change one character, and
verify again to see the real primitive reject. Every number on the page is computed in your
browser during that run.

## What Can Go Wrong

- **Keying a Merkle–Damgård hash by prefixing.** The append/length-extension forgery. It is the
  reason HMAC exists, and the reason KMAC does not need it. The attack itself is played out in
  [crypto-lab-mac-race](https://github.com/systemslibrarian/crypto-lab-mac-race) and
  [crypto-lab-babel-hash](https://github.com/systemslibrarian/crypto-lab-babel-hash).
- **Reusing one XOF across subsystems.** Without a customization string, output meant for one
  purpose is valid output for another, and values can be replayed across the boundary.
- **Assuming a longer KMAC tag contains the shorter one.** It does not: KMAC absorbs
  `right_encode(L)`, so the requested length changes the input. KMACXOF is the variant with the
  prefix property. Stage 4 computes both.
- **Reading an accepted tag as more than it is.** Verification compares the supplied tag with the tag recomputed
  over the current key, message bytes and parameters. An empty key gives a reproducible value
  anyone can compute. Authentication relies on a secret key. It says nothing about who
  computed it, when, or whether the message should be acted on — a replayed old message and tag
  verify perfectly.
- **Trusting a comparison that returns early.** A verifier that stops at the first mismatching
  byte leaks information through timing. The comparison here accumulates the XOR of every byte
  pair and tests once — the right shape, though JavaScript still makes no timing promise.

## Real-World Usage

NIST SP 800-185 defines KMAC as a variable-length MAC and pseudorandom function. SP 800-108 uses it in KDF-KMAC with an input key, context, length and label. It is not a CNSA 2.0 algorithm. NSA's
[CNSA 2.0 FAQ](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0_FAQ_.PDF)
(October 2026, Ver. 2.2) answers "Can I use SHA-3 as a hash?" with "No, neither SHA-3 nor SHAKE
are approved for use in CNSA 2.0 as a general-purpose hash algorithm", answers "No" to using
SHA-3 "as a pseudo-random function in deterministic random bit generators (DRBGs) and key
derivation functions (KDFs)", and allows SHA3-384 or SHA3-512 only "for internal hardware
functionality" such as boot integrity checks or where an approved algorithm's own standard
prescribes it (LMS parameter sets in SP 800-208). CNSA 2.0's hashes are SHA-384 and SHA-512
(FIPS 180-4); KMAC appears nowhere in it.
cSHAKE's domain separation is the same idea ML-KEM and ML-DSA rely on to keep
their internal hash uses independent, though neither standard uses cSHAKE:
[FIPS 203 §4.1](https://csrc.nist.gov/pubs/fips/203/final) picks a plain FIPS 202 function per
role (SHA3-256 for H, SHA3-512 for G, SHAKE256 for J and PRF, SHAKE128 for the XOF), and
[FIPS 204 §3.7](https://csrc.nist.gov/pubs/fips/204/final) uses plain SHAKE128/SHAKE256 while
§5.2–5.3 prefix the signed message with a domain-separator byte and context string
(`IntegerToBytes(0,1) ‖ IntegerToBytes(|ctx|,1) ‖ ctx`). Both cite SP 800-185 only for its
incremental Init/Absorb/Squeeze API. (This demo builds the primitives only; no protocol is built
here.)

**Standards reviewed — November 15, 2026.** FIPS 203 §4.1 and FIPS 204 §3.7 and §5.2–5.4 were
re-read against the published PDFs; the paragraph above previously called cSHAKE "the same
mechanism" ML-KEM and ML-DSA rely on. The same paragraph also called KMAC the KDF of choice in
"CNSA 2.0-aligned and post-quantum key schedules"; NSA's CNSA 2.0 advisory (Table II: SHA-384
or SHA-512, FIPS 180-4) and the CNSA 2.0 FAQ (October 2026, Ver. 2.2) were read, and neither
lists KMAC, SHA-3 or SHAKE for general-purpose hashing or key derivation, so that claim was
removed here, in KNOWN-GAPS.md and in the page's scope panel.

## Further reading

The reading section is visible after the pipeline and scope notes, before Related demos.
DOIs, editions and Master Catalog identities were checked on **21 December 2026 UTC**.
This is a bibliographic update, not a new scientific reading or full accuracy pass;
[the verification record](docs/doi-verification.json) preserves that scope.

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **SHA3-256, SHAKE and the shared permutation.** National Institute of Standards and Technology (US). SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions. FIPS 202, 2015. [doi:10.6028/NIST.FIPS.202](https://doi.org/10.6028/NIST.FIPS.202). Defines the hash and extendable-output functions used in the first two stages.
- **cSHAKE, KMAC and KMACXOF.** John Kelsey, Shu-jen Chang and Ray Perlner. SHA-3 Derived Functions: cSHAKE, KMAC, TupleHash, and ParallelHash. NIST SP 800-185, 2016. [doi:10.6028/NIST.SP.800-185](https://doi.org/10.6028/NIST.SP.800-185). Defines the customization and keyed functions used in the last two stages; this link is to the final 2016 edition.
- **Original sponge construction proof.** Guido Bertoni, Joan Daemen, Michaël Peeters, Gilles Van Assche. On the Indifferentiability of the Sponge Construction. Advances in Cryptology — EUROCRYPT 2008, LNCS 4965, pp. 181–197, 2008. [doi:10.1007/978-3-540-78967-3_11](https://doi.org/10.1007/978-3-540-78967-3_11). Bertoni, Daemen, Peeters and Van Assche’s original sponge proof supplies the construction foundation beneath the pipeline. FIPS 202 and SP 800-185 separately define the concrete functions, suffixes and encodings executed here.
- **Origin of the Keccak design.** Guido Bertoni, Joan Daemen, Michaël Peeters, Gilles Van Assche. The Making of KECCAK. Cryptologia 38(1), pp. 26–60, 2014. [doi:10.1080/01611194.2013.856818](https://doi.org/10.1080/01611194.2013.856818). The designers trace how Keccak grew out of their attempts to fix PANAMA (which led to RadioGatún), how the sponge construction went from a way of stating security claims to the basis of a real design, and the design choices in Keccak, whose permutation every stage of this page runs.
- **HMAC comparison construction.** H. Krawczyk, M. Bellare, R. Canetti. HMAC: Keyed-Hashing for Message Authentication. RFC 2104, RFC Editor, 1997. [doi:10.17487/RFC2104](https://doi.org/10.17487/RFC2104). The keyed-hash construction is the primary comparison reading for the HMAC-versus-KMAC discussion. This page implements KMAC on the Keccak sponge; HMAC is a separate construction with its own hash and key processing.
- **Attacks on secret-prefix MACs.** Bart Preneel, Paul C. van Oorschot. MDx-MAC and Building Fast MACs from Hash Functions. Advances in Cryptology — CRYPTO ’95, pp. 1–14, 1995. [doi:10.1007/3-540-44750-4_1](https://doi.org/10.1007/3-540-44750-4_1). Shows that the secret-prefix method, the SHA-256(key ‖ message) construction of the closing contrast panel, is unsatisfactory as a MAC, as are the secret-suffix and envelope methods, and describes a generic forgery attack on iterated MACs.
- **Key-recovery cryptanalysis of round-reduced KMAC.** Zheng Li, Xiaoyang Dong, Wenquan Bi, Keting Jia, Xiaoyun Wang, Willi Meier. New Conditional Cube Attack on Keccak Keyed Modes. IACR Transactions on Symmetric Cryptology 2019(2), pp. 94–124, 2019. [doi:10.46586/tosc.v2019.i2.94-124](https://doi.org/10.46586/tosc.v2019.i2.94-124). Extends the conditional cube attack of Huang et al. to recover keys from round-reduced Keccak keyed modes, including 7-round Keccak-MAC-512 and 9-round KMAC256; the KMAC on this page runs all 24 rounds of Keccak-f[1600].
- **Power-analysis attack on keyed Keccak hardware.** Pei Luo, Yunsi Fei, Xin Fang, A. Adam Ding, David R. Kaeli, Miriam Leeser. Side-Channel Analysis of MAC-Keccak Hardware Implementations. Proceedings of the Fourth Workshop on Hardware and Architectural Support for Security and Privacy (HASP 2015), ACM, pp. 1–8, 2015. [doi:10.1145/2768566.2768567](https://doi.org/10.1145/2768566.2768567). Shows from power traces that an unprotected FPGA implementation of MAC-Keccak, a Keccak MAC under a secret key, is vulnerable to side-channel attacks on its key, with a new attack that targets the output of the first round, and discusses countermeasures; the code on this page is a teaching implementation, not a hardened one.

<!-- END GENERATED FURTHER READING -->

The list above is generated from `src/reading.json`, which also holds each entry's Master Catalog
identity. The SP 800-185 entry cites the final 2016 edition. Author spelling follows NIST; Crossref
currently spells the second author's surname “Change”.

Additional catalog selections checked on **22 December 2026 UTC**. Earlier scientific and policy review dates remain unchanged.

Research and attack papers (the Keccak design history, secret-prefix MAC attacks, round-reduced KMAC cryptanalysis and a power-analysis attack) checked on **23 December 2026 UTC**: each DOI's title, year and first author against OpenAlex and the Master Catalog, and each note against the paper's abstract.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Inside SHA-3](https://systemslibrarian.github.io/crypto-lab-inside-sha3/)
- [MAC Race](https://systemslibrarian.github.io/crypto-lab-mac-race/)
- [Babel Hash](https://systemslibrarian.github.io/crypto-lab-babel-hash/)
- [Collision Vault](https://systemslibrarian.github.io/crypto-lab-collision-vault/)
- [Hash Zoo](https://systemslibrarian.github.io/crypto-lab-hash-zoo/)

<!-- END GENERATED RELATED DEMOS -->

## How to Run Locally

```bash
npm ci
npm run dev            # http://localhost:5173/crypto-lab-kmac-gate/
npm test               # unit tests, including 21 spec KATs
npm run build          # reading:check, tsc --noEmit && vite build
npm run reading:write  # rewrites the reading and related lists here and on the page
npm run test:browser   # 64 Playwright tests: axe WCAG gate + theme contract + claims suite
```

`npm run test:browser` builds first, then serves `dist/` on port 4202, so what is tested is what
ships.

## Build & Verify

**Vitest runs the unit tests, including 21 spec known-answer tests.**

| Suite | File | What it covers |
| --- | --- | --- |
| Permutation | `src/keccak/keccak-f1600.test.ts` | ρ offsets and ι round constants **derived** from their FIPS 202 definitions and asserted equal to the published tables; the all-zero-state vectors |
| FIPS 202 KATs | `src/keccak/fips202.test.ts` | 4 SHA3-256 + 2 SHAKE known answers, rate-boundary inputs, the prefix property |
| SP 800-185 KATs | `src/keccak/sp800-185.test.ts` | all 4 cSHAKE, 6 KMAC and 6 KMACXOF sample values, the encoding functions, the SHAKE fallback |
| Cross-oracle | `src/keccak/oracle.test.ts` | agreement with **two independent implementations** — OpenSSL via `node:crypto` for FIPS 202, `js-sha3` for SP 800-185 — across message lengths straddling both rate boundaries |
| Architecture | `src/keccak/architecture.test.ts` | the "one sponge" claim, behaviourally and structurally |
| Demo layer | `src/demo/*.test.ts` | tag/verify accept and every reject path, verdict retirement and the no-op guard, trace fidelity, the run report's parts-sum-to-whole |
| Pipeline spine | `src/demo/pipeline.test.ts` | the Keccak-f[1600] step is identical in all four modes; a step is marked changed only when its value really differs; padding offsets come from structural metadata, including for messages containing `0x06`/`0x1f`/`0x04`/`0x80` as data; capacity lanes are zero before the permutation and non-zero after |

`js-sha3` and `node:crypto` are **test-only oracles**. Neither is imported by the app bundle,
which is hand-rolled down to the permutation.

**Browser tests (Playwright).** `e2e/a11y.spec.ts` runs `@axe-core/playwright` against the
production build for zero WCAG 2.1 A/AA violations across **six interaction states** (first
paint, mid-trace, cSHAKE fallback, tag accepted, verdict retired, tag rejected), plus an
arithmetic contrast sweep that measures every text node against the surface it
is actually drawn on, a `[hidden]` leak probe, and a keyboard-reachability check on every
scrollable region. `e2e/claims.spec.ts` checks the page cannot claim what it did not compute:
every headline value is re-derived independently, every failure path is exercised, and verdict
retirement and its no-op guard are asserted. `e2e/theme.spec.ts` asserts the theme contract below.

The accessibility gate blocks the deploy: `.github/workflows/deploy.yml` runs the unit tests, the
typechecked build, and the browser suite before publishing — on pull requests as well as on
pushes, so a Dependabot bump is judged by the same gate before it can merge itself.

## Theme

The page is dark, and there is no way to change it. `<head>` pins `data-theme="dark"` with a
literal before first paint, overwriting any stored preference rather than reading one.

This lab was built before the fleet-wide toggle removal and was missed by it, so until now it
still shipped the old header toggle — which persisted its choice, meaning a single past click
pinned a returning visitor to the light palette forever. Both the button and its handler are
gone, the boot script writes instead of reads, and `e2e/theme.spec.ts` blocks the deploy if
either comes back. The `[data-theme='light']` block left in `src/styles.css` is dead code:
nothing selects it.

## Performance

Every mode is computed synchronously on each keystroke. A typical render runs the permutation
about 26 times per render — 7 for the four mode operations themselves and 19 more for the side-by-side comparisons the page computes as evidence — well under a millisecond of Keccak work — so the page
recomputes everything from scratch rather than caching, which is also what keeps any two panels
from describing different runs. The BigInt implementation is considerably slower than an
optimised 32-bit-lane one; that is a deliberate trade for readability.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
