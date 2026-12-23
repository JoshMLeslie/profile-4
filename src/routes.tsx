import { Navigate, Route, Routes } from 'react-router';
import App from './App.tsx';
import AboutComponent from './components/About.tsx';
import BlogLayoutComponent from './components/BlogLayout.tsx';
import CalendarComponent from './components/Calendar.tsx';
import CaseStudyComponent from './components/CaseStudy.tsx';
import HomeComponent from './components/Home.tsx';
import ResumeComponent from './components/Resume.tsx';
import ShelfPage from './components/Shelf.tsx';

/** The route tree, shared by the browser entry and the build-time renderer. */
const AppRoutes: React.FC = () => (
	<Routes>
		<Route path="/" element={<App />}>
			<Route index element={<AboutComponent />} />
			<Route path="about" element={<Navigate to="/" replace />} />
			<Route path="calendar" element={<CalendarComponent />} />
			<Route path="resume" element={<ResumeComponent />} />
			<Route path="games" element={<ShelfPage id="games" />} />
			<Route path="apps" element={<ShelfPage id="apps" />} />
			<Route path="munode/apps" element={<ShelfPage id="munode" />} />
			<Route path="blog/:blogName" element={<BlogLayoutComponent />} />
			<Route path="case-study/:caseName" element={<CaseStudyComponent />} />
			<Route path="*" element={<HomeComponent />} />
		</Route>
	</Routes>
);

export default AppRoutes;
