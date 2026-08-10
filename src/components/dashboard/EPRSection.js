'use client';

import { Scale, Factory, Recycle, BarChart3, FileText, Users } from 'lucide-react';

export default function EPRSection() {
  return (
    <div className="dashboard-section">
      <p className="section-label">Policy & Advocacy</p>
      <h2 className="section-title">Why Extended Producer Responsibility Matters</h2>
      <p className="section-subtitle">
        Extended Producer Responsibility (EPR) is a policy approach that holds
        manufacturers accountable for the entire lifecycle of their products —
        including the waste they create.
      </p>

      <div className="epr-grid">
        <div className="epr-card">
          <div className="epr-card-icon">
            <Scale size={20} />
          </div>
          <h3>Shifting the Burden</h3>
          <p>
            Today, the cost of managing plastic pollution falls on communities
            and local governments. EPR shifts this financial and operational
            burden to the companies that produce the packaging in the first place.
          </p>
        </div>

        <div className="epr-card">
          <div className="epr-card-icon">
            <Factory size={20} />
          </div>
          <h3>Incentivizing Better Design</h3>
          <p>
            When producers bear the cost of disposal, they have a direct
            financial incentive to design packaging that is easier to recycle,
            reuse, or compost — reducing waste at the source.
          </p>
        </div>

        <div className="epr-card">
          <div className="epr-card-icon">
            <Recycle size={20} />
          </div>
          <h3>Closing the Loop</h3>
          <p>
            EPR programs fund collection, sorting, and recycling infrastructure.
            This creates a circular system where materials are recovered and
            reused instead of polluting the environment.
          </p>
        </div>

        <div className="epr-card">
          <div className="epr-card-icon">
            <BarChart3 size={20} />
          </div>
          <h3>Data-Driven Accountability</h3>
          <p>
            Trash audits like Track The Trash generate the evidence needed to
            identify the biggest polluters. This data is essential for holding
            brands accountable under EPR frameworks.
          </p>
        </div>

        <div className="epr-card">
          <div className="epr-card-icon">
            <FileText size={20} />
          </div>
          <h3>Policy Precedent</h3>
          <p>
            Over 400 EPR programs exist globally across 30+ countries. Nations
            implementing EPR have seen measurable reductions in packaging waste
            and increased recycling rates.
          </p>
        </div>

        <div className="epr-card">
          <div className="epr-card-icon">
            <Users size={20} />
          </div>
          <h3>Community Empowerment</h3>
          <p>
            EPR ensures that communities are not left to clean up after
            corporations. It transforms local cleanup data into a powerful
            advocacy tool for systemic change.
          </p>
        </div>
      </div>

      <div className="epr-callout">
        <h3>How Track The Trash Supports <span className="accent">EPR Advocacy</span></h3>
        <p>
          Every item counted during a cleanup event becomes a data point. When
          aggregated, this data reveals which brands contribute the most to
          environmental pollution. This evidence is critical for policymakers,
          regulators, and advocacy groups pushing for EPR legislation — proving
          that corporate responsibility cannot remain voluntary.
        </p>
      </div>
    </div>
  );
}
