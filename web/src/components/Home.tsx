import type { Joint } from '../features/movements/joints'
import { text } from '../text'
import { JointPicker } from './JointPicker'

interface Props {
  onPick: (joint: Joint) => void
}

/** Measuring without a patient: pick the joint; nothing is saved. */
export function Home({ onPick }: Props) {
  return (
    <main className="page home">
      <a className="back-link" href="#/patients">
        {text.app.backToPatients}
      </a>
      <h1 className="title">{text.quick.title}</h1>
      <p className="lead">{text.quick.lead}</p>
      <JointPicker onPick={onPick} soonLabel={text.sessionStart.soon} />
    </main>
  )
}
