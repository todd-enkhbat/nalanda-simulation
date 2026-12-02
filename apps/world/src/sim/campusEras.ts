/** These are stops on the model timeline. A regnal year, a stratigraphic level and a calendar date carry different precision. */
export const campusEras = [
  {
    year: 450, date: "5th-century model view", title: "A foundation remembered",
    claim: "nalanda-site.founder.beal-1884-siyuki-vol2",
    text: "Writing in the seventh century, Xuanzang reports a tradition that King Śakrāditya founded a monastery here. The account gives neither a fifth-century calendar date nor an excavated footprint. The slider opens a representative early view.",
  },
  {
    year: 540, date: "6th-century model view", title: "Six patrons in the written tradition",
    claim: "nalanda-site.building-sequence.beal-1884-siyuki-vol2",
    text: "Xuanzang’s record and Huili’s biography describe six royal patrons adding monasteries in succession. Their accounts differ on the direction of Vajra’s addition. The sequence has no secure match to the numbered ruins or to the year 540.",
  },
  {
    year: 640, date: "c. 640 CE", title: "Harṣa’s brass-clad vihāra",
    claim: "siladitya-brass-vihara.construction-status.beal-1911-life",
    text: "Xuanzang describes Śīlāditya’s vihāra under construction. Huili’s biography first describes unfinished work and later reports a completed building beside Nālandā. The precise year of completion and the building’s archaeological identity remain open.",
  },
  {
    year: 680, date: "Late 7th century", title: "A student’s morning",
    claim: "daily-routine-c690.bathing-time.takakusu-1896-yijing",
    text: "Yijing describes monks setting out for nearby pools at the morning signal and carrying bathing cloths. The model follows one student from a cell to the water along a proposed route.",
  },
  {
    year: 850, date: "9th century", title: "Five villages for a monastery",
    claim: "nalanda-site.monastery-endowment.sastri-1942-epigraphy",
    text: "Bālaputradeva of Suvarṇadvīpa commissioned a monastery at Nālandā. Devapāla endowed it with revenue from five villages for the residents, manuscript copying and repairs. Excavators associate the copper plate with Monastery 1. Its findspot alone cannot identify the beneficiary’s building.",
  },
  {
    year: 1170, date: "Late Pāla period", title: "A manuscript dated by a reign",
    claim: "nalanda-site.manuscript-witness.weissenborn-2012-publisher",
    text: "The publisher of Weissenborn’s study attributes MS Hodgson 1, an illustrated Perfection of Wisdom manuscript, to Nālandā. It dates the copy to Govindapāla’s fourth regnal year. The slider’s 1170 CE is a viewing choice, independent of that regnal date.",
  },
  {
    year: 1235, date: "13th century", title: "A smaller community",
    claim: "nalanda-site.late-occupation.icomos-2016-evaluation",
    text: "ICOMOS describes continued use of a few monasteries after the attacks, with reduced patronage into about the fourteenth century. The model’s mounds simplify a long transition. Individual monasteries’ last years of occupation remain uncertain.",
  },
  {
    year: 1924, date: "1923–24 season", title: "Four courtyard pavements",
    claim: "monastery-4.phase-level-height-court-pavements.asi-ar-1923-24",
    text: "A test pit in the north-east corner of Monastery 4 exposed three brick pavements below a concrete surface. In the north-west corner the excavators found no trace of the second pavement from the top. The reconstruction extends those local observations across the court.",
  },
  {
    year: 2020, date: "2020 survey data", title: "Measuring Temple 3",
    claim: "temple-3.survey-documentation.iirs-geospatial-atlas",
    text: "The IIRS atlas illustrates laser survey data and a digital blueprint of the surviving stūpa. The campus you can walk through is the project’s registered reconstruction. The atlas also identifies where its monastery illustration adds missing architecture.",
  },
] as const;

export function closestEra(year: number) {
  return campusEras.reduce((best, next) => Math.abs(year - next.year) < Math.abs(year - best.year) ? next : best);
}
