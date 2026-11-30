import { AdminSection } from '@/admin-ui/section';
import { Surveys } from './Surveys';
import { SurveyModal } from './SurveyModal';

export default function SurveysPage() {
  return <AdminSection name="surveys">
    <Surveys />
    <SurveyModal />
  </AdminSection>;
}
