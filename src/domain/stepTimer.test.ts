import { stepTimerSec, timerFromText } from './stepTimer'

describe('timerFromText', () => {
  it('reads minutes, seconds and hours written in a step', () => {
    expect(timerFromText('Cuire 8 min.')).toBe(480)
    expect(timerFromText('Faire revenir l’oignon 3 minutes en remuant.')).toBe(180)
    expect(timerFromText('Remuer 30 secondes.')).toBe(30)
    expect(timerFromText('Chauffer environ 20 s au micro-ondes.')).toBe(20)
    expect(timerFromText('Réfrigérer au moins 2 heures.')).toBe(7200)
    expect(timerFromText('Placer au réfrigérateur au moins 4 h.')).toBe(14400)
    expect(timerFromText('Enfourner 1 h 30.')).toBe(5400)
    expect(timerFromText('Enfourner 1h30.')).toBe(5400)
    expect(timerFromText('Laisser mijoter 1,5 heure.')).toBe(5400)
  })

  it('takes the short end of a range, to check doneness in time', () => {
    expect(timerFromText('Les faire dorer 6 à 8 min en remuant.')).toBe(360)
    expect(timerFromText('Cuire 20-25 min.')).toBe(1200)
  })

  it('ignores quantities, temperatures and steps without a duration', () => {
    expect(timerFromText('Ajouter {200 g} de lardons.')).toBeUndefined()
    expect(timerFromText('Préchauffer le four à 180 °C.')).toBeUndefined()
    expect(timerFromText('Cuire le temps indiqué sur le paquet.')).toBeUndefined()
    expect(timerFromText('Laisser tiédir quelques minutes.')).toBeUndefined()
    expect(timerFromText('Ajouter {2} sachets de levure.')).toBeUndefined()
    expect(timerFromText('Couper en 4 morceaux.')).toBeUndefined()
  })

  it('takes the first duration of a step', () => {
    expect(timerFromText('Ajouter les lardons ({200 g}) et cuire 5 min, puis 2 min à couvert.')).toBe(300)
  })
})

describe('stepTimerSec', () => {
  it('keeps a timer set by hand, else reads the text', () => {
    expect(stepTimerSec({ id: 's', text: 'Enfourner et cuire.', timerSec: 900 })).toBe(900)
    expect(stepTimerSec({ id: 's', text: 'Cuire 8 min.', timerSec: 600 })).toBe(600)
    expect(stepTimerSec({ id: 's', text: 'Cuire 8 min.' })).toBe(480)
    expect(stepTimerSec({ id: 's', text: 'Mélanger.' })).toBeUndefined()
  })
})
