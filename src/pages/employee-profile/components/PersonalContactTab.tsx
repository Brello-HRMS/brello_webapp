import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import {
  addMyEmergencyContact,
  updateMyPersonalDetails,
} from '../../../features/employee/api/employee';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import {
  emergencyContactSchema,
  personalDetailsSchema,
} from '../../../features/employee/validation/myProfileSchemas';

import { formatDateInput, getErrMsg, getFirstError, type ProfileDetail } from './profileHelpers';

type PersonalDetailsFormData = z.infer<typeof personalDetailsSchema>;
type EmergencyContactFormData = z.infer<typeof emergencyContactSchema>;

const GENDER_OPTIONS = ['MALE', 'FEMALE', 'OTHER'];
const MARITAL_OPTIONS = ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'];
const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATION_OPTIONS = ['FATHER', 'MOTHER', 'GUARDIAN', 'FRIEND', 'RELATIVE'];

interface PersonalContactTabProps {
  detail: ProfileDetail;
  refreshProfile: () => Promise<void>;
  styles: Record<string, string>;
}

/**
 * Renders and edits personal details and emergency contacts for the logged-in employee.
 */
export const PersonalContactTab: React.FC<PersonalContactTabProps> = ({
  detail,
  refreshProfile,
  styles,
}) => {
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [addingEmergency, setAddingEmergency] = useState(false);

  const {
    register: registerPersonal,
    handleSubmit: handlePersonalSubmit,
    reset: resetPersonal,
  } = useForm<PersonalDetailsFormData>({
    resolver: zodResolver(personalDetailsSchema),
    defaultValues: {
      phone: '',
      dob: '',
      gender: '',
      maritalStatus: '',
      bloodGroup: '',
      presentAddress: '',
      permanentAddress: '',
    },
  });

  const {
    register: registerEmergency,
    handleSubmit: handleEmergencySubmit,
    reset: resetEmergency,
  } = useForm<EmergencyContactFormData>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: { name: '', relation: 'FATHER', phone: '', email: '' },
  });

  const startEditPersonal = () => {
    resetPersonal({
      phone: detail.phone ?? '',
      dob: formatDateInput(detail.profile?.dob),
      gender: detail.profile?.gender ?? '',
      maritalStatus: '',
      bloodGroup: '',
      presentAddress: detail.profile?.address ?? '',
      permanentAddress: '',
    });
    setEditingPersonal(true);
  };

  const handleSavePersonal = handlePersonalSubmit(
    async (data) => {
      try {
        setSavingPersonal(true);
        const payload: Record<string, string> = {};
        if (data.phone) payload.phone = data.phone;
        if (data.dob) payload.dob = data.dob;
        if (data.gender) payload.gender = data.gender;
        if (data.maritalStatus) payload.maritalStatus = data.maritalStatus;
        if (data.bloodGroup) payload.bloodGroup = data.bloodGroup;
        if (data.presentAddress) payload.presentAddress = data.presentAddress;
        if (data.permanentAddress) payload.permanentAddress = data.permanentAddress;

        await updateMyPersonalDetails(payload);
        await refreshProfile();
        setEditingPersonal(false);
        showToast('Personal details updated', 'success');
      } catch (err) {
        showToast(getErrMsg(err, 'Failed to update personal details'), 'error');
      } finally {
        setSavingPersonal(false);
      }
    },
    (errs) => {
      showToast(getFirstError(errs) || 'Please check your personal details', 'error');
    },
  );

  const handleAddEmergencyContact = handleEmergencySubmit(
    async (data) => {
      try {
        setAddingEmergency(true);
        await addMyEmergencyContact({
          name: data.name,
          relation: data.relation,
          phone: data.phone,
          email: data.email || undefined,
        });
        await refreshProfile();
        resetEmergency({ name: '', relation: 'FATHER', phone: '', email: '' });
        showToast('Emergency contact added', 'success');
      } catch (err) {
        showToast(getErrMsg(err, 'Failed to add emergency contact'), 'error');
      } finally {
        setAddingEmergency(false);
      }
    },
    (errs) => {
      showToast(getFirstError(errs) || 'Name and phone are required', 'error');
    },
  );

  return (
    <div className={styles.sectionStack}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Personal Information</h3>
          {!editingPersonal && (
            <Button variant="outline" onClick={startEditPersonal}>
              Edit Details
            </Button>
          )}
        </div>

        {editingPersonal ? (
          <form className={styles.sectionStack} onSubmit={handleSavePersonal}>
            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="profile-phone">Phone (E.164)</label>
                <input
                  id="profile-phone"
                  placeholder="+919876543210"
                  {...registerPersonal('phone')}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-dob">Date of Birth</label>
                <input id="profile-dob" type="date" {...registerPersonal('dob')} />
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-gender">Gender</label>
                <select id="profile-gender" {...registerPersonal('gender')}>
                  <option value="">Select gender</option>
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-marital">Marital Status</label>
                <select id="profile-marital" {...registerPersonal('maritalStatus')}>
                  <option value="">Select marital status</option>
                  {MARITAL_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-blood">Blood Group</label>
                <select id="profile-blood" {...registerPersonal('bloodGroup')}>
                  <option value="">Select blood group</option>
                  {BLOOD_GROUP_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-present-address">Present Address</label>
                <input id="profile-present-address" {...registerPersonal('presentAddress')} />
              </div>
              <div className={styles.field}>
                <label htmlFor="profile-permanent-address">Permanent Address</label>
                <input id="profile-permanent-address" {...registerPersonal('permanentAddress')} />
              </div>
            </div>
            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={savingPersonal}>
                {savingPersonal ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditingPersonal(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className={styles.grid}>
            <div className={styles.field}>
              <label>Work Email</label>
              <span className={styles.fieldValue}>{detail.email}</span>
            </div>
            <div className={styles.field}>
              <label>Phone</label>
              <span className={styles.fieldValue}>{detail.phone || '—'}</span>
            </div>
            <div className={styles.field}>
              <label>Date of Birth</label>
              <span className={styles.fieldValue}>
                {formatDateInput(detail.profile?.dob) || '—'}
              </span>
            </div>
            <div className={styles.field}>
              <label>Gender</label>
              <span className={styles.fieldValue}>{detail.profile?.gender || '—'}</span>
            </div>
            <div className={styles.field}>
              <label>Address</label>
              <span className={styles.fieldValue}>{detail.profile?.address || '—'}</span>
            </div>
          </div>
        )}
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Emergency Contacts</h3>
        </div>
        {detail.emergencyContact?.length > 0 ? (
          <div className={styles.list} style={{ marginBottom: 16 }}>
            {detail.emergencyContact.map((ec) => (
              <div key={ec.id} className={styles.listItem}>
                <div className={styles.listMain}>
                  <strong>{ec.name}</strong>
                  <span>
                    {ec.relation || ec.relationship} &middot; {ec.phone}
                    {ec.email ? ` · ${ec.email}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: '0 0 0.875rem', fontSize: 13, color: '#6b7280' }}>
            No emergency contacts added yet.
          </p>
        )}

        <form className={styles.grid} onSubmit={handleAddEmergencyContact}>
          <div className={styles.field}>
            <label htmlFor="ec-name">Contact Name</label>
            <input id="ec-name" placeholder="Full name" {...registerEmergency('name')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="ec-relation">Relation</label>
            <select id="ec-relation" {...registerEmergency('relation')}>
              {RELATION_OPTIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="ec-phone">Phone</label>
            <input id="ec-phone" placeholder="+919876543210" {...registerEmergency('phone')} />
          </div>
          <div className={styles.field}>
            <label htmlFor="ec-email">Email (Optional)</label>
            <input
              id="ec-email"
              type="email"
              placeholder="contact@example.com"
              {...registerEmergency('email')}
            />
          </div>
          <div className={styles.actions} style={{ alignSelf: 'end' }}>
            <Button type="submit" variant="primary" disabled={addingEmergency}>
              <Plus size={16} />
              <span>{addingEmergency ? 'Adding...' : 'Add Contact'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
