import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Theme } from '@/src/theme/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Página no encontrada' }} />
      <View style={styles.container}>
        <Text style={styles.title}>Esta página no existe</Text>
        <Text style={styles.subtitle}>
          Vuelve al inicio de Quarto Studio para explorar nuestros planes y
          reservar.
        </Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Volver al inicio</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: Theme.colors.white,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: Theme.colors.navy,
  },
  subtitle: {
    fontSize: 14,
    color: Theme.colors.textBody,
    marginTop: 8,
    textAlign: 'center',
  },
  link: {
    marginTop: 20,
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Theme.radius.pill,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '700',
    color: Theme.colors.white,
  },
});
