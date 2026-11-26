
import './Loader.css';
import logo from './assets/alxtech-logo.png';

function Loader({ message = 'Processing your request...' }) {
  return (
    <div className="alx-loader-overlay" role="status" aria-live="polite">
      <div className="alx-loader-content">
        <div className="alx-loader-logo">
          <img src={logo} alt="ALXTECH logo" />
        </div>

        <div className="alx-loader-ring">
          <span />
          <span />
          <span />
        </div>

        <h2>ALX<span>TECH</span></h2>
        <p className="alx-loader-message">{message}</p>

        <div className="alx-loader-progress">
          <span />
        </div>

        <p className="alx-loader-caption">SECURITY • TECHNOLOGY • TRUST</p>
      </div>
    </div>
  );
}

export default Loader;
