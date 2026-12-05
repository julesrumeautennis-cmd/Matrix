import { Link } from 'react-router-dom';
import { Mark } from '../matrix/Chrome';
import LifeLines from '../matrice/LifeLines';
import '../matrice/lab.css';
export default function Intro() {
  return (
    <div className="mx lab-home">
      <header className="lab-nav">
        <Link className="mx-brand" to="/">
          <Mark />
          Matrix
        </Link>
        <nav aria-label="Main navigation">
          <a href="#method">How it works</a>
          <Link to="/forecast?example=1">
            Example report <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>
      <main>
        <div className="lab-hero">
          <div className="hero-copy">
            <p className="lab-kicker">
              <i /> The life simulator
            </p>
            <h1>
              One life.
              <br />
              <em>
                A hundred
                <br className="hero-break" /> futures.
              </em>
            </h1>
            <p className="hero-lede">
              Give five people from your life a voice. Watch their choices play out across a hundred
              possible futures, then explore what changes and what repeats.
            </p>
            <div className="hero-actions">
              <Link className="lab-primary" to="/forecast?new=1">
                Simulate my life <span aria-hidden="true">↗</span>
              </Link>
              <Link className="lab-text" to="/forecast?example=1">
                Explore an example <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <LifeLines />
        </div>
        <section id="method" aria-label="How Matrix works" className="method-strip">
          <div>
            <h2>Your starting point</h2>
            <p>
              Choose a population reference and describe the people who influence you. WhatsApp
              exports are optional.
            </p>
          </div>
          <div>
            <h2>Five voices, two turns</h2>
            <p>
              In each life, every agent offers a response and then replies to another agent,
              remembering its own first choice.
            </p>
          </div>
          <div>
            <h2>A report you can inspect</h2>
            <p>
              Explore all 100 histories, replay their exchanges and compare the sample with
              published US population probabilities.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
