import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import {
  addMyEducation,
  addMyExperience,
  deleteMyEducation,
  deleteMyExperience,
} from '../../../features/employee/api/employee';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import {
  educationEntrySchema,
  experienceEntrySchema,
} from '../../../features/employee/validation/myProfileSchemas';

import { formatDateInput, getErrMsg, getFirstError, type ProfileDetail } from './profileHelpers';

type EducationEntryFormData = z.infer<typeof educationEntrySchema>;
type ExperienceEntryFormData = z.infer<typeof experienceEntrySchema>;

interface BackgroundTabProps {
  detail: ProfileDetail;
  refreshProfile: () => Promise<void>;
  styles: Record<string, string>;
}

/**
 * Manages education history and prior work experience entries for the employee.
 */
export const BackgroundTab: React.FC<BackgroundTabProps> = ({ detail, refreshProfile, styles }) => {
  const [addingEdu, setAddingEdu] = useState(false);
  const [addingExp, setAddingExp] = useState(false);

  const {
    register: registerEdu,
    handleSubmit: handleEduSubmit,
    reset: resetEdu,
  } = useForm<EducationEntryFormData>({
    resolver: zodResolver(educationEntrySchema),
    defaultValues: {
      schoolName: '',
      degree: '',
      fieldOfStudy: '',
      completionDate: '',
      completionYear: '',
    },
  });

  const {
    register: registerExp,
    handleSubmit: handleExpSubmit,
    reset: resetExp,
  } = useForm<ExperienceEntryFormData>({
    resolver: zodResolver(experienceEntrySchema) as never,
    defaultValues: {
      company: '',
      designation: '',
      fromDate: '',
      isCurrent: false,
      description: '',
    },
  });

  const handleAddEducation = handleEduSubmit(
    async (data) => {
      try {
        setAddingEdu(true);
        await addMyEducation({
          schoolName: data.schoolName,
          degree: data.degree,
          fieldOfStudy: data.fieldOfStudy,
          completionDate: data.completionDate || new Date().toISOString().slice(0, 10),
          completionYear: data.completionYear || String(new Date().getFullYear()),
        });
        resetEdu({
          schoolName: '',
          degree: '',
          fieldOfStudy: '',
          completionDate: '',
          completionYear: '',
        });
        await refreshProfile();
        showToast('Education added', 'success');
      } catch (err) {
        showToast(getErrMsg(err, 'Failed to add education'), 'error');
      } finally {
        setAddingEdu(false);
      }
    },
    (errs) => {
      showToast(getFirstError(errs) || 'School, degree, and field of study are required', 'error');
    },
  );

  const handleAddExperience = handleExpSubmit(
    async (data) => {
      try {
        setAddingExp(true);
        await addMyExperience({
          company: data.company,
          designation: data.designation,
          fromDate: data.fromDate,
          isCurrent: data.isCurrent,
          description: data.description || undefined,
        });
        resetExp({
          company: '',
          designation: '',
          fromDate: '',
          isCurrent: false,
          description: '',
        });
        await refreshProfile();
        showToast('Experience added', 'success');
      } catch (err) {
        showToast(getErrMsg(err, 'Failed to add experience'), 'error');
      } finally {
        setAddingExp(false);
      }
    },
    (errs) => {
      showToast(
        getFirstError(errs) || 'Company, designation, and start date are required',
        'error',
      );
    },
  );

  return (
    <div className={styles.sectionStack}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Education</h3>
        </div>
        {detail.education?.length > 0 && (
          <div className={styles.list} style={{ marginBottom: 16 }}>
            {detail.education.map((edu) => (
              <div key={edu.id} className={styles.listItem}>
                <div className={styles.listMain}>
                  <strong>
                    {edu.degree} in {edu.field_of_study}
                  </strong>
                  <span>
                    {edu.school_name}
                    {edu.completion_year ? ` · Class of ${edu.completion_year}` : ''}
                  </span>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await deleteMyEducation(edu.id);
                      await refreshProfile();
                      showToast('Education deleted', 'success');
                    } catch (err) {
                      showToast(getErrMsg(err, 'Failed to delete education'), 'error');
                    }
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        )}
        <form className={styles.grid} onSubmit={handleAddEducation}>
          <div className={styles.field}>
            <label htmlFor="edu-school">Institution</label>
            <input id="edu-school" {...registerEdu('schoolName')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="edu-degree">Degree</label>
            <input id="edu-degree" {...registerEdu('degree')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="edu-field">Field of Study</label>
            <input id="edu-field" {...registerEdu('fieldOfStudy')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="edu-year">Completion Year</label>
            <input id="edu-year" placeholder="2022" {...registerEdu('completionYear')} />
          </div>
          <div className={styles.actions} style={{ alignSelf: 'end' }}>
            <Button type="submit" variant="primary" disabled={addingEdu}>
              <Plus size={16} />
              <span>{addingEdu ? 'Saving...' : 'Add Education'}</span>
            </Button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Prior Experience</h3>
        </div>
        {detail.experience?.length > 0 && (
          <div className={styles.list} style={{ marginBottom: 16 }}>
            {detail.experience.map((exp) => (
              <div key={exp.id} className={styles.listItem}>
                <div className={styles.listMain}>
                  <strong>
                    {exp.designation} &middot; {exp.company}
                  </strong>
                  <span>
                    From {formatDateInput(exp.from_date)}
                    {exp.is_current
                      ? ' · Current'
                      : exp.to_date
                        ? ` to ${formatDateInput(exp.to_date)}`
                        : ''}
                  </span>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await deleteMyExperience(exp.id);
                      await refreshProfile();
                      showToast('Experience deleted', 'success');
                    } catch (err) {
                      showToast(getErrMsg(err, 'Failed to delete experience'), 'error');
                    }
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        )}
        <form className={styles.grid} onSubmit={handleAddExperience}>
          <div className={styles.field}>
            <label htmlFor="exp-company">Company</label>
            <input id="exp-company" {...registerExp('company')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="exp-designation">Designation</label>
            <input id="exp-designation" {...registerExp('designation')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="exp-from">Start Date</label>
            <input id="exp-from" type="date" {...registerExp('fromDate')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="exp-desc">Description</label>
            <input id="exp-desc" {...registerExp('description')} />
          </div>
          <div className={styles.actions} style={{ alignSelf: 'end' }}>
            <Button type="submit" variant="primary" disabled={addingExp}>
              <Plus size={16} />
              <span>{addingExp ? 'Saving...' : 'Add Experience'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
