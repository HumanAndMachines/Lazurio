# Lazurio a Microsoft 365: stránka pro vaše IT

Tuto stránku můžete předat správci Microsoftu 365 ve vaší firmě. Postup krok
po kroku je v [runbooku](microsoft-365.md#postup-it-firmy-výchozí).

## Co to je

Lazurio dává každému uživateli ve firmě vlastní pracovní Environment,
hostované pracovní prostředí, ve kterém za něj pracují AI agenti. Aby agenti mohli pracovat
s poštou, kalendářem a soubory, založíte ve svém tenantu jednu aplikaci
Microsoft Entra „Lazurio (<Organizace>)“:

- jen pro účty vašeho tenantu (single-tenant);
- jen delegovaná oprávnění Microsoft Graph, žádná aplikační;
- veřejný klient (PKCE), bez tajného klíče a certifikátu;
- jeden souhlas jménem organizace, který udělíte vy.

Aplikaci zakládáte a spravujete vy ve svém prohlížeči. Lazurio od vás dostane
jen id tenantu a id aplikace, které nejsou tajné.

## Co může a co ne

Agent jedná vždy za konkrétního přihlášeného uživatele a dosáhne jen tam, kam
smí ten uživatel sám. Správcovské role uživatele k tomu nic nepřidávají.

| Oprávnění | Co dovoluje |
| --- | --- |
| `Mail.ReadWrite` | číst, třídit, přesouvat a mazat poštu, připravovat koncepty |
| `Mail.Send` (jen když Organizace zapne odesílání pošty) | odeslat jen koncept, který už leží ve vlastní schránce přihlášeného uživatele (jiné odesílací operace Lazurio do Integrace nedává); že odchází text schválený uživatelem, drží pravidla práce agentů |
| `Calendars.ReadWrite` | číst, zakládat, měnit a rušit schůzky; účastníkům tím odcházejí pozvánky a zrušení |
| `Files.ReadWrite.All` | číst, nahrávat, měnit a mazat soubory v OneDrivu a knihovnách SharePointu, vytvářet odkazy ke sdílení a zvát lidi |
| `Sites.Read.All` (bez zápisu do seznamů) | najít weby SharePointu, jejich knihovny a seznamy |
| `Sites.ReadWrite.All` (jen když Organizace zapne zápis do seznamů, místo `Sites.Read.All`) | přidat a změnit položku existujícího seznamu SharePointu; položku seznamu smazat, založit seznam ani změnit jeho sloupce, sdílení či oprávnění agent nemůže, protože tyto operace Lazurio do Integrace nedává (soubory v knihovnách dál podle `Files.ReadWrite.All`) |
| `Team.ReadBasic.All`, `Channel.ReadBasic.All`, `ChannelMessage.Read.All` (jen s Teams) | číst týmy, kanály a jejich zprávy s odpověďmi |
| `Chat.Read` (jen s Teams) | číst chaty a jejich zprávy |
| `OnlineMeetings.Read`, `OnlineMeetingTranscript.Read.All` (jen s Teams) | najít schůzku podle odkazu z pozvánky a číst její přepis |
| `openid`, `profile`, `email`, `offline_access`, `User.Read` | přihlášení, vlastní profil, obnova přihlášení |

Co aplikace nemá:

- `Mail.Send`, dokud Organizace nezapne odesílání pošty: do té doby agenti
  e-mail neodešlou, jen připraví koncept;
- žádná aplikační oprávnění ani přístup k adresáři, uživatelům, skupinám
  nebo nastavení tenantu;
- odesílání, úpravy a mazání zpráv v Teams ani nahrávky schůzek: zprávu do
  Teams připraví agent a odešle ji uživatel.

Souhlas udělte vždy na celý seznam oprávnění najednou. Nový souhlas za
organizaci může zrušit oprávnění, která jste udělili dřív.

Zápisy a mazání nebrání oprávnění, ale pravidla práce agentů: navenek
viditelnou změnu dělají jen na pokyn uživatele.

## Kudy tečou data

1. Microsoft Graph → Environment toho uživatele, hostovaný pro vaši
   Organizaci. Mezi tím není žádná další služba.
2. Co agent při práci přečte, odchází k poskytovateli AI modelu, se kterým
   Environment pracuje.
3. Přihlašovací tokeny leží v Environmentu jako nešifrovaný soubor čitelný
   jen jeho uživatelem. Čtou ho všichni agenti v tom Environmentu, správce
   (root) hostitele, na kterém Environmenty Organizace běží, a každý, kdo
   má zálohu Environmentu.

## Kdo se připojuje

Každý uživatel sám: v Lazuriu zvolí „Přidat účet“ a jednou se ve svém
prohlížeči přihlásí pracovním účtem. Tím agenti v jeho Environmentu dostanou
poštu, kalendář, OneDrive a SharePoint toho účtu. Víc účtů vedle sebe je jeho
volba. Lazurio samo žádný účet neodpojí: odpojí ho uživatel tlačítkem
„Odpojit“, nebo vy v Entra (níže). Když Environment přechází na jiného
uživatele, odpojí ten, kdo v něm pracuje, účty, které už používat nemá; na
týmovém Environmentu připojený účet používají všichni jeho agenti. Doporučujeme v *Enterprise applications* zapnout *Assignment
required* a přiřadit skupinu uživatelů, kteří se smějí připojit. Podle Microsoftu
to neomezuje Global Administratory.

## Podmíněný přístup

- Přihlášení se vyhodnocuje na adrese a zařízení uživatele, obnova tokenu a
  volání Graphu na odchozí adrese Environmentu. Pokud máte zásady podle
  lokality, vyžádejte si odchozí adresy Environmentů vaší Organizace.
- Zásada vyžadující vyhovující nebo spravované zařízení zablokuje přihlášení
  z prohlížeče Environmentu (`AADSTS53000`).
- Frekvence přihlášení připojení po uplynutí ukončí (`AADSTS70043`). Uživatel
  se pak připojí znovu.
- Změna hesla může ukončit připojení vzniklé přihlášením heslem, připojení
  z přihlášení bez hesla ale platí dál. K ukončení přístupu proto použijte
  zablokování účtu nebo odvolání relací (níže).

## Jak přístup ukončit

- **Jeden uživatel:** zablokujte účet nebo odvolejte jeho přihlášení. Už vydaný
  přístupový token platí dál, takže přístup skončí až asi do 90 minut. To
  platí i pro odchod z firmy: Lazurio samo nic neodpojí.
- **Celá firma:** v *Enterprise applications* nastavte *Enabled for users to
  sign in* na *No*, nebo odeberte souhlas či aplikaci smažte. To je skutečný
  vypínač; odebrání nastavení v Lazuriu existující připojení neodpojí.

## Kde to uvidíte

- **Přihlašovací protokoly Entra** (*Sign-in logs*): každé přihlášení a
  obnovu tokenu aplikace „Lazurio (<Organizace>)“, včetně adresy.
- **Jednotný protokol auditu** Microsoft Purview: operace s poštou a soubory
  pod účtem daného uživatele.

## Proč u aplikace stojí „Unverified“

Aplikaci jste zaregistrovali vy ve svém tenantu, takže vydavatelem je vaše
firma, ne Lazurio. Ověření vydavatele (publisher verification) se týká
aplikací nabízených cizím tenantům; u aplikace jen pro váš tenant se
souhlasem správce na fungování nic nemění.

## Kontakt

- Lazurio: <jméno, e-mail, telefon>
- Admin vaší Organizace v Lazuriu: <jméno, e-mail>
