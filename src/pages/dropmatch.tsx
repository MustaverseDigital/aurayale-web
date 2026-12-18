import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Layers3, ScanLine, Ticket } from "lucide-react";
import { DropmatchWordmark } from "../components/landing/DropmatchWordmark";
import styles from "../styles/dropmatch.module.css";
import webglRelease from "../../webgl-release.json";

const assets = "/images/dropmatch";
const url = "https://www.mustaversegames.xyz/dropmatch";
const title = "DROPMATCH｜IP 卡牌賽事平台｜邁思達 Mustaverse";
const description = "用本季卡組和你推的創作者同場打牌，到決賽現場帶走見證卡，再透過名場面卡重看關鍵一手。探索 DROPMATCH 的參賽、應援與收藏方式。";

const entries = [
  { icon: Layers3, title: "數位賽季通行證", price: "190", format: "純數位", text: "想從牌桌開始？通行證包含完整數位卡組與賽季獎勵，一次備齊這季要用的牌。" },
  { icon: ScanLine, title: "參賽卡包", price: "380", format: "實體＋數位", text: "想把角色帶在身邊？卡包裡有一張 NFC 實體角色卡，感應卡片就能用隨附的數位卡組上場。" },
];

const moments = [
  ["duel", "直播對局", "你在直播裡看到的每一步，都來自創作者與社群實際打過的對局。"],
  ["selection", "賽事認定", "開賽前會公布認定標準，賽後依標準選出值得留下的那一局。"],
  ["signature", "本人簽名", "由授權簽署者親筆簽名，連同簽署紀錄一起留存。"],
  ["replay", "綁定回放", "卡片對應到當場的對局紀錄，重播時看得到關鍵一手的前因後果。"],
  ["seal", "封裝編號", "實體卡封裝後登錄唯一編號，讓你核對手上這張卡對應哪一場比賽。"],
  ["tap", "感應重播", "規劃用手機隔著封裝感應 NFC，就能和朋友一起重看那一局。"],
];

function PlayAurayale() {
  if (webglRelease.accountEnabled) {
    return <Link className={styles.primary} href="/battle" prefetch={false}>登入奧拉遠征 <ArrowRight size={18} aria-hidden="true" /></Link>;
  }
  // eslint-disable-next-line @next/next/no-html-link-for-pages
  return <a className={styles.primary} href="/exhibition">試玩奧拉遠征 <ArrowRight size={18} aria-hidden="true" /></a>;
}

export default function DropmatchPage() {
  return (
    <div lang="zh-Hant" className={styles.page}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Mustaverse Digital" />
        <meta property="og:locale" content="zh_TW" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        <meta property="og:image" content={`https://www.mustaversegames.xyz${assets}/arena.webp`} />
        <meta property="og:image:alt" content="紫青燈光下的 DROPMATCH 競技場與封裝典藏卡" />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>
      <header className={styles.header}>
        <div className={styles.navbar}>
          <Link href="/" className={styles.brand} aria-label="返回 Mustaverse 官網首頁">
            <Image src={assets + "/emblem.webp"} width={44} height={44} alt="" />
            <span><DropmatchWordmark width={126} decorative /></span>
          </Link>
          <nav aria-label="DROPMATCH 導覽">
            <a href="#season">參賽方式</a>
            <a href="#finals">決賽應援</a>
            <a href="#moments">名場面卡</a>
          </nav>
        </div>
      </header>
      <main>
        <section className={styles.hero} aria-labelledby="dropmatch-title">
          <div className={styles.art}>
            <Image src={assets + "/arena.webp"} width={1100} height={1080} sizes="(max-width: 680px) 100vw, 61vw" priority alt="舞台大螢幕上，紫髮與藍髮卡司對戰。台前的封裝卡收藏了同一幕。" />
          </div>
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}><i aria-hidden="true" /> IP 卡牌賽事平台</p>
              <h1 id="dropmatch-title"><DropmatchWordmark width={800} /></h1>
              <p lang="en" className={styles.tagline}>Cast the match. Seal the moment.</p>
              <p className={styles.statement}>這一季，<br />和你推的偶像同場打牌。</p>
              <p className={styles.heroText}>帶著本季卡組，在《奧拉遠征》接下挑戰。決賽裡扭轉勝負的那一手，還有機會成為一張能重播的親簽卡。</p>
              <div className={styles.actions}>
                <PlayAurayale />
                <a className={styles.secondary} href="#season">看看怎麼參加 <ArrowDown size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </div>
        </section>

        <section id="season" className={styles.section} aria-labelledby="play-title">
          <p className={styles.label} lang="en">CHAPTER 01 ／ PLAY</p>
          <h2 id="play-title">想和推一起打？先選你的卡組。</h2>
          <p className={styles.intro}>每季以一個 IP 設計專屬玩法。整副參賽卡組都能定價買齊，無須付費抽卡。選好入場方式，就能專心研究下一手要怎麼出。</p>
          <p className={styles.notice}>第零季規劃中。以下金額皆為新台幣未稅試算，售價、場次與發行方式以開賽公告為準。</p>
          <div className={styles.entries}>
            {entries.map(({ icon: Icon, title, format, price, text }) => (
              <article className={styles.entry} key={title}>
                <div className={styles.entryHead}>
                  <span className={styles.format}>{format}</span>
                  <Icon size={27} strokeWidth={1.4} aria-hidden="true" />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
                <div className={styles.price}><small>試算價</small><strong>{price}</strong> 元</div>
              </article>
            ))}
          </div>
        </section>

        <section id="finals" className={styles.finals} aria-labelledby="finals-title">
          <div className={styles.finalsInner}>
            <div className={styles.stage}>
              <Image src={assets + "/finals-stage.webp"} width={1070} height={498} sizes="(max-width: 680px) 100vw, 52vw" alt="決賽舞台大螢幕上映出兩位卡司與對戰牌桌的示意圖" />
            </div>
            <div className={styles.finalsCopy}>
              <p className={styles.label} lang="en">CHAPTER 02 ／ WITNESS</p>
              <h2 id="finals-title">把「那天我也在」<br />留在見證卡上。</h2>
              <p className={styles.intro}>喜歡在台下應援？規劃中的實體決賽會為到場觀眾準備見證卡。卡上印著你親眼看過的場次，多年後還能指給朋友看。</p>
              <div className={styles.ticket}>
                <Ticket size={24} aria-hidden="true" />
                <div><strong>決賽門票 · 含見證卡</strong><span>到場領取，見證卡不另售</span></div>
                <b>500 <small>元／試算</small></b>
              </div>
            </div>
          </div>
        </section>

        <section id="moments" className={styles.section} aria-labelledby="moments-title">
          <p className={styles.label} lang="en">CHAPTER 03 ／ COLLECT</p>
          <h2 id="moments-title">這張親簽卡，記得翻盤的那一手。</h2>
          <p className={styles.intro}>名場面卡收藏的是一場真實對局。從直播到封裝，這六步把當時的選擇、簽名與回放留在同一張卡上。</p>
          <ol className={styles.steps}>
            {moments.map(([image, name, text]) => (
              <li key={image}>
                <Image unoptimized src={`${assets}/${image}.webp`} width={261} height={194} alt="" />
                <h3>{name}</h3><p>{text}</p>
              </li>
            ))}
          </ol>
          <article className={styles.collectible}>
            <Image unoptimized src={assets + "/moment-card.webp"} width={224} height={228} alt="印有紫色晶體的封裝名場面卡示意圖" />
            <div><h3>名場面卡</h3><p>每季規劃十張。每張都有簽名、唯一編號，以及對應的對局回放。</p></div>
            <div className={styles.collectPrice}><strong>8,000 <small>元起</small></strong><span>未稅試算 · 規劃定價或拍賣</span></div>
          </article>
        </section>

        <section className={styles.join}>
          <div className={styles.next}>
            <div><h2>下一局，換你出牌。</h2><p className={styles.intro}>{webglRelease.accountEnabled ? "登入《奧拉遠征》，從你的第一手牌開始。" : "進入《奧拉遠征》展場版，從你的第一手牌開始。"}</p></div>
            <PlayAurayale />
          </div>
        </section>
      </main>
    </div>
  );
}
