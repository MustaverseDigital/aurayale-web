import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Layers3, Swords, Trophy, Users } from "lucide-react";
import { DropmatchWordmark } from "../components/landing/DropmatchWordmark";
import styles from "../styles/dropmatch.module.css";

const assets = "/images/dropmatch";
const url = "https://www.mustaversegames.xyz/dropmatch";
const title = "DROPMATCH｜IP 卡牌賽事平台｜邁思達 Mustaverse";
const description = "每一季，一個 IP 與社群在《奧拉遠征》一起對戰。從線上賽季到決賽，把簽名、對局紀錄與回放封存成限定卡。";

const season = [
  { icon: Users, title: "一個 IP", text: "每季邀請一組 IP 卡司，讓角色、創作者與社群一起上場。" },
  { icon: Swords, title: "一種玩法", text: "在《奧拉遠征》為本季設計專屬卡組與挑戰，從組隊戰到副本競速。" },
  { icon: Trophy, title: "一場決賽", text: "從線上開賽一路打到決賽，現場觀眾也能帶走記下場次的見證卡。" },
  { icon: Layers3, title: "一批限定卡", text: "打出關鍵一局，讓簽名、對局與回放一起留在這一季的名場面卡上。" },
];

const moments = [
  ["duel", "直播對局", "IP 本人與社群在遊戲裡交手。"],
  ["selection", "賽事認定", "依開賽前公告的標準選出關鍵對局。"],
  ["signature", "本人簽名", "授權簽署者在卡上簽名，留下紀錄。"],
  ["replay", "綁定回放", "將卡片連到這一局的賽事紀錄與回放。"],
  ["seal", "封裝編號", "將卡片封裝，登錄唯一的典藏編號。"],
  ["tap", "感應重播", "規劃以 NFC 隔著封裝感應，再看一次那一局。"],
];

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
            <a href="#season">賽季玩法</a>
            <a href="#moments">名場面卡</a>
            <Link href="/contact" className={styles.contact}>合作洽詢 <ArrowUpRight size={16} /></Link>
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
              <p className={styles.statement}>IP 成局，封存名場面。<br />你也是名場面的卡司。</p>
              <Link className={styles.primary} href="/battle" prefetch={false}>加入賽季 <ArrowRight size={18} aria-hidden="true" /></Link>
            </div>
          </div>
        </section>
        <section id="season" className={styles.section}>
          <p className={styles.label} lang="en">{"// THE SEASON"}</p>
          <h2>每一季，只做四件事</h2>
          <div className={styles.seasonGrid}>
            {season.map(({ icon: Icon, title, text }) => (
              <article key={title} className={styles.seasonItem}>
                <Icon size={25} strokeWidth={1.5} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <div className={styles.vault}>
          <section id="moments" className={styles.section}>
            <p className={styles.label} lang="en">{"// SEAL THE MOMENT"}</p>
            <h2>從直播對局，到一張封裝卡</h2>
            <p className={styles.intro}>這張卡記下誰在場、哪一手改變了戰局，以及如何重看那一刻。</p>
            <ol className={styles.steps}>
              {moments.map(([image, name, text]) => (
                <li key={image}>
                  <Image unoptimized src={`${assets}/${image}.webp`} width={261} height={194} alt="" />
                  <h3>{name}</h3><p>{text}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <section className={styles.next}>
          <div>
            <p className={styles.label} lang="en">{"// NEXT MATCH"}</p>
            <h2>讓你的 IP 成為下一季的主角</h2>
            <p className={styles.intro}>DROPMATCH 源自邁思達的 FCG Night 未來卡牌遊戲之夜。第零季規劃以自有 IP 試辦，歡迎創作者與製卡、典藏夥伴洽談後續賽季。</p>
          </div>
          <Link className={styles.primary} href="/contact">洽談賽季合作 <ArrowRight size={18} /></Link>
        </section>
      </main>
    </div>
  );
}
