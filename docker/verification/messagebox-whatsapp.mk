.PHONY: mb4-native-whatsapp-test mb4-native-whatsapp-guard-negative mb4-native-whatsapp-selfcheck mb4-native-whatsapp-syntax
mb4-native-whatsapp-test:
	/bin/sh docker/verification/messagebox-whatsapp.sh run
mb4-native-whatsapp-guard-negative:
	/bin/sh docker/verification/messagebox-whatsapp.sh missing-controller-proof-negative
mb4-native-whatsapp-selfcheck:
	/bin/sh docker/verification/messagebox-whatsapp.sh selfcheck
mb4-native-whatsapp-syntax:
	/bin/sh docker/verification/messagebox-whatsapp.sh syntax
