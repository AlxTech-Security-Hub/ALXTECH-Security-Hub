
import { useState } from 'react';
import './App.css';
import logo from './assets/alxtech-logo.png';
import AdminDashboard from './AdminDashboard';
import Loader from './Loader';

import {
  ShieldCheck,
  Camera,
  MapPin,
  Siren,
  Menu,
  X,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

const services = [
  {
    title: 'Cyber Security',
    description:
      'Protecting websites, applications, servers and sensitive information.',
    icon: ShieldCheck
  },
  {
    title: 'CCTV Installation',
    description:
      'Professional surveillance systems for homes and businesses.',
    icon: Camera
  },
  {
    title: 'GPS Tracking',
    description:
      'Vehicle tracking and monitoring solutions for better security.',
    icon: MapPin
  },
  {
    title: 'Alarm Systems',
    description:
      'Intelligent alarm solutions for homes and commercial properties.',
    icon: Siren
  }
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({
    type: '',
    message: ''
  });

 if (
  window.location.pathname === '/admin' ||
  window.location.pathname === '/admin-login'
) {
  return <AdminDashboard />;
}

  async function handleContactSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const customerData = Object.fromEntries(formData.entries());

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await fetch(`${API_URL}/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(customerData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || 'Unable to submit your request.'
        );
      }

      setFeedback({
        type: 'success',
        message: result.message || 'Your request was submitted successfully.'
      });

      form.reset();
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Request failed. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <>
      {submitting && (
        <Loader message="Securely sending your request..." />
      )}

      <div className="website">
        <nav className="navbar">
          <a href="#home" className="logo" onClick={closeMenu}>
            ALX<span>TECH</span>
          </a>

          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>

          <div className={`nav-links ${menuOpen ? 'nav-links-open' : ''}`}>
            <a href="#home" onClick={closeMenu}>Home</a>
            <a href="#services" onClick={closeMenu}>Services</a>
            <a href="#about" onClick={closeMenu}>About Us</a>
            <a href="#contact" onClick={closeMenu}>Contact</a>
          </div>

          <a href="#contact" className="nav-button" onClick={closeMenu}>
            Get Protected <ArrowRight size={16} />
          </a>
        </nav>

        <main>
          <section className="hero" id="home">
            <div className="hero-content">
              <p className="subtitle">YOUR SECURITY, OUR PRIORITY</p>

              <h1>
                Protecting Your
                <span> Digital & Physical </span>
                World.
              </h1>

              <p className="description">
                Advanced cybersecurity and intelligent security
                solutions designed to protect your business,
                home, data and digital assets.
              </p>

              <div className="hero-buttons">
                <a href="#services" className="primary-btn">
                  Explore Services <ArrowRight size={17} />
                </a>

                <a href="#contact" className="secondary-btn">
                  Contact Us
                </a>
              </div>

              <div className="hero-trust">
                <span><CheckCircle2 size={17} /> Digital Protection</span>
                <span><CheckCircle2 size={17} /> Physical Security</span>
              </div>
            </div>

            <div className="hero-image-container">
              <img
                src={logo}
                alt="ALXTECH Security Hub logo"
                className="hero-visual"
              />

              <div className="shield">
                <p className="ss">SECURITY SYSTEMS</p>
                <div className="status">
                  <span className="status-dot" />
                  SECURITY SOLUTIONS
                </div>
              </div>
            </div>
          </section>

          <section className="services" id="services">
            <div className="section-heading">
              <p>WHAT WE DO</p>
              <h2>Our Security Solutions</h2>
              <span>
                Complete protection for your digital
                and physical environment.
              </span>
            </div>

            <div className="service-grid">
              {services.map((service) => {
                const Icon = service.icon;

                return (
                  <article className="service-card" key={service.title}>
                    <div className="service-icon">
                      <Icon size={38} strokeWidth={1.8} />
                    </div>

                    <h3>{service.title}</h3>
                    <p>{service.description}</p>

                    <a href="#contact">
                      Learn More <ArrowRight size={16} />
                    </a>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="about" id="about">
            <p>WHY CHOOSE US?</p>
            <h2>Your Safety Matters to Us.</h2>

            <span>
              ALXTECH combines digital expertise and modern
              security technology to help protect people,
              properties and businesses.
            </span>

            <div className="about-highlights">
              <div>
                <ShieldCheck size={25} />
                <h3>Digital Security</h3>
                <p>Protection for your digital environment.</p>
              </div>

              <div>
                <Camera size={25} />
                <h3>Physical Security</h3>
                <p>Security solutions for properties and businesses.</p>
              </div>

              <div>
                <MapPin size={25} />
                <h3>Smart Monitoring</h3>
                <p>Modern tracking and monitoring solutions.</p>
              </div>
            </div>
          </section>

          <section className="contact" id="contact">
            <h2>Let's Secure What Matters.</h2>
            <p>Talk to our security solutions team today.</p>

            <form
              className="contact-form"
              onSubmit={handleContactSubmit}
            >
              <input
                type="text"
                name="name"
                placeholder="Your Full Name"
                autoComplete="name"
                maxLength={100}
                required
                disabled={submitting}
              />

              <input
                type="email"
                name="email"
                placeholder="Your Email Address"
                autoComplete="email"
                maxLength={150}
                required
                disabled={submitting}
              />

              <input
                type="tel"
                name="phone"
                placeholder="Your Phone Number"
                autoComplete="tel"
                maxLength={30}
                required
                disabled={submitting}
              />

              <select
                name="service"
                required
                defaultValue=""
                disabled={submitting}
              >
                <option value="" disabled>Select a Service</option>
                <option>Cyber Security</option>
                <option>CCTV Installation</option>
                <option>GPS Tracking</option>
                <option>Alarm Systems</option>
              </select>

              <textarea
                name="message"
                placeholder="Tell us how we can help you"
                rows="5"
                maxLength={2000}
                required
                disabled={submitting}
              />

              {feedback.message && (
                <p
                  className={`form-feedback ${feedback.type}`}
                  role="status"
                  aria-live="polite"
                >
                  {feedback.message}
                </p>
              )}

              <button type="submit" disabled={submitting}>
                {submitting ? 'Sending Request...' : 'Send Request'}
              </button>
            </form>
          </section>
        </main>

        <footer>
          <p>
            © {new Date().getFullYear()} ALXTECH Security Hub.
            All rights reserved.
          </p>
          <p>Al Ameen Isah Adam, Read:</p>
          <p>Cyber Security & Ethical Hacker</p>
        </footer>
      </div>
    </>
  );
}

export default App;
