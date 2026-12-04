import { JOINTS, offered, type Joint } from '../features/movements/joints'
import { MoveGuide } from './MoveGuide'

interface Props {
  onPick: (joint: Joint) => void
}

/** First screen: pick the joint to measure; joints not offered yet are shown as coming soon. */
export function Home({ onPick }: Props) {
  return (
    <main className="home">
      <h1 className="home-title">Range of motion</h1>
      <p className="home-lead">Choose the joint to measure.</p>
      <ul className="joints">
        {JOINTS.map((joint) => {
          const ready = offered(joint, location.search).length > 0
          return (
            <li key={joint.id}>
              <button className="joint" disabled={!ready} onClick={() => onPick(joint)}>
                <span className="joint-figure" aria-hidden="true">
                  {joint.figure && <MoveGuide figure={joint.figure} />}
                </span>
                <span className="joint-text">
                  <span className="joint-name">
                    {joint.name}
                    {!ready && <span className="soon">Soon</span>}
                  </span>
                  <span className="joint-covers">{joint.covers}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
